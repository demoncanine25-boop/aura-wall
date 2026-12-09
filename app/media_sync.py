import asyncio
import os
import re
import time
from typing import Dict, List, Optional, Tuple
import syncedlyrics
from winrt.windows.media.control import (
    GlobalSystemMediaTransportControlsSessionManager as MediaManager,
)

try:
    from mutagen.mp3 import MP3
    from mutagen.id3 import ID3NoHeaderError
    HAS_MUTAGEN = True
except ImportError:
    HAS_MUTAGEN = False

LRC_LINE_RE = re.compile(r"\[(\d+):(\d+(?:\.\d+)?)\](.*)")
WORD_TAG_RE = re.compile(r"<(\d+):(\d+(?:\.\d+)?)>([^<]*)")
STOP_WORDS = {
    "the", "a", "an", "of", "to", "in", "on", "and",
    "feat", "ft", "remix", "official", "audio", "video", "mp3", "lyrics",
}


def _clean_str(val: Optional[str]) -> str:
    if not val:
        return ""
    return val.replace("\ufeff", "").strip()


def _parse_timestamp_sec(mins: str, secs: str) -> float:
    return int(mins) * 60.0 + float(secs)


def _tokenize(text: str) -> set:
    return {
        t.lower()
        for t in re.findall(r"[a-z0-9]+", _clean_str(text), re.IGNORECASE)
        if len(t) > 1 and t.lower() not in STOP_WORDS
    }


def parse_lrc(lrc_text: str) -> List[Dict]:
    """
    Parses standard [mm:ss.xx] lines and optional <mm:ss.xx> word timestamps.
    Also supports plain unsynced lyrics lines as fallback cues.
    """
    raw_lines: List[Tuple[float, str]] = []
    has_timestamps = False

    for line in lrc_text.splitlines():
        line = _clean_str(line)
        if not line:
            continue
        if re.match(r"^\[[a-z]{2,4}:.*\]$", line, re.IGNORECASE):
            continue
        match = LRC_LINE_RE.match(line)
        if match:
            has_timestamps = True
            ts = _parse_timestamp_sec(match.group(1), match.group(2))
            content = _clean_str(match.group(3))
            if content:
                raw_lines.append((ts, content))
        else:
            raw_lines.append((-1.0, line))

    if not raw_lines:
        return []

    if has_timestamps:
        timed = [(t, c) for t, c in raw_lines if t >= 0]
        timed.sort(key=lambda item: item[0])
    else:
        timed = [(float(i * 3.5), c) for i, (_, c) in enumerate(raw_lines)]

    cues: List[Dict] = []
    for idx, (start_t, content) in enumerate(timed):
        if idx + 1 < len(timed):
            end_t = max(start_t + 0.8, timed[idx + 1][0] - 0.05)
        else:
            end_t = start_t + 4.0

        word_matches = list(WORD_TAG_RE.finditer(content))
        words: List[Dict] = []

        if word_matches:
            clean_parts = []
            for w_idx, wm in enumerate(word_matches):
                w_start = _parse_timestamp_sec(wm.group(1), wm.group(2))
                w_text = _clean_str(wm.group(3))
                if not w_text:
                    continue
                if w_idx + 1 < len(word_matches):
                    w_end = max(
                        w_start + 0.12,
                        _parse_timestamp_sec(
                            word_matches[w_idx + 1].group(1),
                            word_matches[w_idx + 1].group(2),
                        ),
                    )
                else:
                    w_end = end_t
                clean_parts.append(w_text)
                words.append({"text": w_text, "start": w_start, "end": w_end})
            clean_text = " ".join(clean_parts)
        else:
            clean_text = content
            tokens = [tok for tok in clean_text.split() if tok]
            duration = max(0.4, end_t - start_t)
            step = duration / max(1, len(tokens))
            for t_idx, tok in enumerate(tokens):
                w_start = start_t + t_idx * step
                words.append({"text": tok, "start": w_start, "end": w_start + step})

        cues.append({
            "start": start_t,
            "end": end_t,
            "text": clean_text,
            "words": words,
        })

    return cues


class MediaSyncEngine:
    def __init__(
        self,
        music_folder: str = r"E:\Songs",
        now_playing_file: str = r"E:\MusicBee\AppData\Tags.txt",
    ):
        self.music_folder = music_folder
        self.now_playing_file = now_playing_file
        self._current_track_key: Optional[str] = None
        self._cues: List[Dict] = []
        self._last_position_sec: float = 0.0
        self._last_update_monotonic: float = time.monotonic()
        self._is_playing: bool = False
        self._title: str = ""
        self._artist: str = ""

    def _find_mp3_file(self, title: str, artist: str, track_path: str = "") -> Optional[str]:
        if track_path and os.path.isfile(track_path) and track_path.lower().endswith(".mp3"):
            return track_path

        if not self.music_folder or not os.path.isdir(self.music_folder):
            return None

        title_tokens = _tokenize(title)
        if not title_tokens:
            return None

        best_mp3 = None
        best_score = 0.0

        for root, _, files in os.walk(self.music_folder):
            for fname in files:
                if not fname.lower().endswith(".mp3"):
                    continue
                stem_tokens = _tokenize(os.path.splitext(fname)[0])
                if not stem_tokens:
                    continue
                overlap = len(title_tokens & stem_tokens) / len(title_tokens)
                if overlap >= 0.75 and overlap > best_score:
                    best_score = overlap
                    best_mp3 = os.path.join(root, fname)

        return best_mp3

    def _extract_mp3_lyrics(self, mp3_path: Optional[str]) -> Optional[str]:
        if not HAS_MUTAGEN or not mp3_path or not os.path.isfile(mp3_path):
            return None
        try:
            audio = MP3(mp3_path)
            if not audio.tags:
                return None
            for key, frame in audio.tags.items():
                if key.startswith("USLT") and getattr(frame, "text", None):
                    return _clean_str(str(frame.text))
        except (ID3NoHeaderError, Exception):
            pass
        return None

    def _find_local_lrc(self, title: str, artist: str, mp3_path: Optional[str] = None) -> Optional[str]:
        if mp3_path:
            direct_lrc = os.path.splitext(mp3_path)[0] + ".lrc"
            if os.path.isfile(direct_lrc):
                with open(direct_lrc, "r", encoding="utf-8", errors="ignore") as f:
                    return _clean_str(f.read())

        title_tokens = _tokenize(title)
        target_tokens = _tokenize(f"{artist} {title}")
        if not title_tokens:
            return None

        search_roots = []
        if self.music_folder and os.path.isdir(self.music_folder):
            search_roots.append(self.music_folder)
        search_roots.append(os.getcwd())

        best_path = None
        best_ratio = 0.0

        for base_dir in search_roots:
            for root, _, files in os.walk(base_dir):
                if "venv" in root.lower() or ".git" in root.lower():
                    continue
                for fname in files:
                    if not fname.lower().endswith(".lrc"):
                        continue
                    stem_tokens = _tokenize(os.path.splitext(fname)[0])
                    if not stem_tokens:
                        continue
                    title_overlap = len(title_tokens & stem_tokens) / len(title_tokens)
                    total_overlap = len(target_tokens & stem_tokens) / max(1, len(target_tokens))
                    score = title_overlap * 0.7 + total_overlap * 0.3
                    if title_overlap >= 0.75 and score > best_ratio:
                        best_ratio = score
                        best_path = os.path.join(root, fname)

        if best_path:
            with open(best_path, "r", encoding="utf-8", errors="ignore") as f:
                return _clean_str(f.read())
        return None

    def _load_lyrics_for_track(self, title: str, artist: str, track_path: str = ""):
        self._cues = []
        mp3_path = self._find_mp3_file(title, artist, track_path=track_path)
        print(f"[AuraWall] Track: '{artist} - {title}' | MP3 match: {mp3_path}")

        lyrics_text = self._find_local_lrc(title, artist, mp3_path=mp3_path)
        if lyrics_text:
            print("[AuraWall] Loaded local .lrc file.")

        if not lyrics_text:
            lyrics_text = self._extract_mp3_lyrics(mp3_path)
            if lyrics_text:
                print("[AuraWall] Loaded embedded MP3 lyrics.")

        if not lyrics_text and title:
            clean_title = re.sub(r"[\(\[\{].*?[\)\]\}]", "", title).replace("_", " ").strip()
            clean_artist = re.sub(r"[\(\[\{].*?[\)\]\}]", "", artist).replace("_", " ").strip()
            queries = [q for q in [f"{clean_artist} {clean_title}".strip(), clean_title] if q]

            for query in queries:
                print(f"[AuraWall] Searching online lyrics for: '{query}'...")
                try:
                    lyrics_text = syncedlyrics.search(
                        query,
                        synced_only=False,
                        providers=["Lrclib", "Musixmatch"],
                    )
                    if lyrics_text:
                        lyrics_text = _clean_str(lyrics_text)
                        print("[AuraWall] Found online lyrics.")
                        save_dir = (
                            os.path.dirname(mp3_path)
                            if mp3_path
                            else (self.music_folder if os.path.isdir(self.music_folder) else os.getcwd())
                        )
                        base_name = (
                            os.path.splitext(os.path.basename(mp3_path))[0]
                            if mp3_path
                            else re.sub(r'[\\/:*?"<>|]+', "_", query).strip()
                        )
                        cache_path = os.path.join(save_dir, f"{base_name}.lrc")
                        with open(cache_path, "w", encoding="utf-8") as f:
                            f.write(lyrics_text)
                        break
                except Exception as exc:
                    print(f"[AuraWall] Online lyric search error: {exc}")
                    lyrics_text = None

        self._cues = parse_lrc(lyrics_text) if lyrics_text else []
        print(f"[AuraWall] Parsed lyric cues count: {len(self._cues)}")

    def _read_musicbee_text_file(self) -> bool:
        candidates = [
            self.now_playing_file,
            r"E:\MusicBee\AppData\Tags.txt",
            os.path.join(os.getcwd(), "now_playing.txt"),
            os.path.join(os.getcwd(), "now_playing"),
        ]
        target_file = next((p for p in candidates if p and os.path.isfile(p)), None)
        if not target_file:
            return False

        try:
            with open(target_file, "r", encoding="utf-8", errors="ignore") as f:
                raw = _clean_str(f.read())
        except Exception:
            return False

        if not raw:
            return False

        parts = [_clean_str(p) for p in raw.split("|")]
        title = parts[0] if len(parts) > 0 else ""
        artist = parts[1] if len(parts) > 1 else ""

        if not artist and " - " in title:
            artist, title = title.split(" - ", 1)

        title = _clean_str(title)
        artist = _clean_str(artist)
        if not title:
            return False

        track_key = f"{artist} - {title}"
        # Only reset playback clock when switching to a different song
        if track_key != self._current_track_key:
            self._current_track_key = track_key
            self._title = title
            self._artist = artist
            self._last_position_sec = 0.0
            self._last_update_monotonic = time.monotonic()
            self._is_playing = True
            self._load_lyrics_for_track(title, artist)
        elif not self._is_playing:
            self._is_playing = True
            self._last_update_monotonic = time.monotonic()

        return True

    async def _poll_smtc_async(self):
        manager = await MediaManager.request_async()
        session = manager.get_current_session()
        if not session:
            self._is_playing = False
            return

        props = await session.try_get_media_properties_async()
        title = _clean_str(props.title) if props else ""
        artist = _clean_str(props.artist) if props else ""

        playback_info = session.get_playback_info()
        playing = bool(playback_info and int(playback_info.playback_status) == 4)

        timeline = session.get_timeline_properties()
        pos_sec = (
            timeline.position.total_seconds()
            if timeline and timeline.position
            else self._last_position_sec
        )

        track_key = f"{artist} - {title}"
        if title and track_key != self._current_track_key:
            self._current_track_key = track_key
            self._title = title
            self._artist = artist
            self._last_position_sec = pos_sec
            self._last_update_monotonic = time.monotonic()
            self._load_lyrics_for_track(title, artist)
        else:
            if playing and not self._is_playing:
                self._last_update_monotonic = time.monotonic()
            elif not playing and self._is_playing:
                self._last_position_sec += max(0.0, time.monotonic() - self._last_update_monotonic)
                self._last_update_monotonic = time.monotonic()
            if timeline and timeline.position and abs(pos_sec - self._last_position_sec) > 0.35:
                self._last_position_sec = pos_sec
                self._last_update_monotonic = time.monotonic()

        self._is_playing = playing

    def poll(self) -> Dict:
        if not self._read_musicbee_text_file():
            try:
                asyncio.run(self._poll_smtc_async())
            except Exception:
                pass

        elapsed = (time.monotonic() - self._last_update_monotonic) if self._is_playing else 0.0
        current_time = self._last_position_sec + elapsed

        active_cue = None
        for cue in self._cues:
            if cue["start"] <= current_time <= cue["end"] + 0.5:
                active_cue = cue
                break

        if active_cue is None and self._cues:
            if current_time < self._cues[0]["start"]:
                active_cue = self._cues[0]
            else:
                active_cue = self._cues[-1]

        return {
            "playing": self._is_playing,
            "title": self._title,
            "artist": self._artist,
            "time": current_time,
            "cue": active_cue,
        }