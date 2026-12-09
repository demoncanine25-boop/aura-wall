import json
import math
import os
import threading
import time
import urllib.parse
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer


AUTH_URL = "https://accounts.spotify.com/authorize"
TOKEN_URL = "https://accounts.spotify.com/api/token"
CURRENTLY_PLAYING_URL = "https://api.spotify.com/v1/me/player/currently-playing"
SCOPES = "user-read-currently-playing user-read-playback-state"


class SpotifyClient:
    def __init__(self, config: dict, base_dir: str):
        self.config = config
        self.base_dir = base_dir
        self._lock = threading.Lock()
        self._tokens = self._load_tokens()
        self._last_poll = 0.0
        self._poll_interval = 1.6
        self._last_fetch_mono = time.monotonic()
        self._cached_track = None
        self._is_playing = False
        self._progress_ms = 0
        self._duration_ms = 0

    def _spotify_cfg(self) -> dict:
        cfg = self.config.get("spotify")
        return cfg if isinstance(cfg, dict) else {}

    def _token_path(self) -> str:
        raw = self._spotify_cfg().get("token_file", "data/spotify_tokens.json")
        if os.path.isabs(raw):
            return raw
        return os.path.join(self.base_dir, raw)

    def _load_tokens(self) -> dict:
        path = self._token_path()
        if not os.path.exists(path):
            return {}
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    def _save_tokens(self):
        path = self._token_path()
        try:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                json.dump(self._tokens, f, indent=2)
        except Exception:
            pass

    def is_configured(self) -> bool:
        client_id = str(self._spotify_cfg().get("client_id", "")).strip()
        return bool(client_id)

    def is_authenticated(self) -> bool:
        return bool(self._tokens.get("refresh_token") or self._tokens.get("access_token"))

    def authorize_interactive(self) -> bool:
        sp_cfg = self._spotify_cfg()
        client_id = str(sp_cfg.get("client_id", "")).strip()
        client_secret = str(sp_cfg.get("client_secret", "")).strip()
        redirect_uri = str(sp_cfg.get("redirect_uri", "http://127.0.0.1:8765/callback")).strip()

        if not client_id:
            return False

        parsed = urllib.parse.urlparse(redirect_uri)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 8765
        path = parsed.path or "/callback"

        auth_code_holder = {"code": None, "error": None}

        class CallbackHandler(BaseHTTPRequestHandler):
            def do_GET(self):
                req_parsed = urllib.parse.urlparse(self.path)
                if req_parsed.path != path:
                    self.send_response(404)
                    self.end_headers()
                    return

                qs = urllib.parse.parse_qs(req_parsed.query)
                if "code" in qs:
                    auth_code_holder["code"] = qs["code"][0]
                    body = b"<h2>AuraWall connected to Spotify. You can close this tab.</h2>"
                    self.send_response(200)
                else:
                    auth_code_holder["error"] = qs.get("error", ["access_denied"])[0]
                    body = b"<h2>Spotify authorization was cancelled or failed.</h2>"
                    self.send_response(400)

                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, format, *args):
                return

        try:
            server = HTTPServer((host, port), CallbackHandler)
        except OSError:
            return False

        server.timeout = 1.0
        query = urllib.parse.urlencode({
            "client_id": client_id,
            "response_type": "code",
            "redirect_uri": redirect_uri,
            "scope": SCOPES,
        })
        webbrowser.open(f"{AUTH_URL}?{query}", new=1)

        deadline = time.monotonic() + 120.0
        while time.monotonic() < deadline and auth_code_holder["code"] is None and auth_code_holder["error"] is None:
            server.handle_request()

        server.server_close()

        code = auth_code_holder["code"]
        if not code:
            return False

        payload = {
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": redirect_uri,
            "client_id": client_id,
        }
        if client_secret:
            payload["client_secret"] = client_secret

        return self._request_token(payload)

    def _request_token(self, form_data: dict) -> bool:
        encoded = urllib.parse.urlencode(form_data).encode("utf-8")
        req = urllib.request.Request(
            TOKEN_URL,
            data=encoded,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except Exception:
            return False

        access_token = data.get("access_token")
        if not access_token:
            return False

        with self._lock:
            self._tokens["access_token"] = access_token
            if data.get("refresh_token"):
                self._tokens["refresh_token"] = data["refresh_token"]
            expires_in = int(data.get("expires_in", 3600))
            self._tokens["expires_at"] = time.time() + max(30, expires_in - 30)
            self._save_tokens()

        return True

    def _ensure_access_token(self) -> str:
        with self._lock:
            token = self._tokens.get("access_token", "")
            expires_at = float(self._tokens.get("expires_at", 0))
            refresh_token = self._tokens.get("refresh_token", "")

        if token and time.time() < expires_at:
            return token

        if not refresh_token:
            return token

        sp_cfg = self._spotify_cfg()
        client_id = str(sp_cfg.get("client_id", "")).strip()
        client_secret = str(sp_cfg.get("client_secret", "")).strip()
        if not client_id:
            return ""

        payload = {
            "grant_type": "refresh_token",
            "refresh_token": refresh_token,
            "client_id": client_id,
        }
        if client_secret:
            payload["client_secret"] = client_secret

        if self._request_token(payload):
            with self._lock:
                return self._tokens.get("access_token", "")
        return ""

    def _poll_api(self):
        token = self._ensure_access_token()
        if not token:
            return

        req = urllib.request.Request(
            CURRENTLY_PLAYING_URL,
            headers={"Authorization": f"Bearer {token}"},
            method="GET",
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                if resp.status == 204:
                    with self._lock:
                        self._is_playing = False
                        self._last_fetch_mono = time.monotonic()
                    return
                payload = json.loads(resp.read().decode("utf-8"))
        except Exception:
            return

        item = payload.get("item") if isinstance(payload, dict) else None
        is_playing = bool(payload.get("is_playing")) if isinstance(payload, dict) else False
        progress_ms = int(payload.get("progress_ms") or 0) if isinstance(payload, dict) else 0

        title = ""
        artist = ""
        album = ""
        cover_url = ""
        duration_ms = 0

        if isinstance(item, dict):
            title = str(item.get("name") or "")
            duration_ms = int(item.get("duration_ms") or 0)
            artists = item.get("artists") or []
            if isinstance(artists, list):
                artist = ", ".join(str(a.get("name", "")) for a in artists if isinstance(a, dict) and a.get("name"))
            album_obj = item.get("album")
            if isinstance(album_obj, dict):
                album = str(album_obj.get("name") or "")
                images = album_obj.get("images") or []
                if isinstance(images, list) and len(images) > 0:
                    cover_url = str(images[0].get("url") or "")

        with self._lock:
            self._is_playing = is_playing
            self._progress_ms = progress_ms
            self._duration_ms = duration_ms
            self._last_fetch_mono = time.monotonic()
            if title or artist:
                self._cached_track = {
                    "title": title,
                    "artist": artist,
                    "album": album,
                    "cover_url": cover_url,
                    "duration_sec": duration_ms / 1000.0 if duration_ms > 0 else 0.0,
                }

    def get_media_and_audio(self) -> tuple[dict, dict] | None:
        if not self.is_configured() or not self.is_authenticated():
            return None

        now_mono = time.monotonic()
        if now_mono - self._last_poll >= self._poll_interval:
            self._last_poll = now_mono
            threading.Thread(target=self._poll_api, daemon=True).start()

        with self._lock:
            playing = self._is_playing
            elapsed_since_fetch = max(0.0, now_mono - self._last_fetch_mono) if playing else 0.0
            current_sec = (self._progress_ms / 1000.0) + elapsed_since_fetch
            track = dict(self._cached_track) if self._cached_track else None

        if not track:
            return None

        # Gentle beat-paced motion when playing so visualizers stay alive without local audio files
        t = time.monotonic()
        if playing:
            bass = 0.42 + 0.32 * math.sin(t * 3.9) + 0.14 * math.cos(t * 7.8)
            bass = max(0.05, min(1.0, bass))
            energy = 0.48 + 0.25 * math.sin(t * 2.3 + 0.7)
            energy = max(0.1, min(1.0, energy))
        else:
            bass = 0.05
            energy = 0.08

        spectrum = []
        for i in range(48):
            norm = i / 47.0
            if playing:
                env = math.sin(norm * math.pi)
                wave = 0.45 + 0.35 * math.sin(t * (3.2 + norm * 4.5) + i * 0.35)
                val = max(0.05, min(1.0, (0.18 + bass * 0.45 * (1.0 - norm * 0.6)) * wave * (0.4 + 0.6 * env)))
            else:
                val = 0.05 + 0.02 * math.sin(t * 1.5 + i * 0.25)
            spectrum.append(round(val, 4))

        label_text = f"{track['title']} — {track['artist']}" if track.get("artist") else track.get("title", "")
        media = {
            "playing": playing,
            "time": round(current_sec, 3),
            "track": track,
            "cue": {
                "text": label_text,
                "start": max(0.0, current_sec - 2.0),
                "end": current_sec + 8.0,
            } if label_text else None,
        }

        audio = {
            "bass": round(bass, 4),
            "energy": round(energy, 4),
            "spectrum": spectrum,
        }

        return media, audio