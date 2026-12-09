import json
import os
import threading
import time
from app.audio_engine import AudioEngine
from app.desktop_host import DesktopWallpaperHost, is_fullscreen_app_active
from app.media_sync import MediaSyncEngine
from app.tray import AuraTray

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_PATH = os.path.join(BASE_DIR, "config.json")
HTML_PATH = os.path.join(BASE_DIR, "web", "index.html")


def load_config() -> dict:
    default_cfg = {
        "music_folder": "E:\\Songs",
        "now_playing_file": "E:\\MusicBee\\AppData\\Tags.txt",
        "fps": 60,
        "lyric_style": "constellation",
        "visualizer_style": "plasma",
        "edge_lightning": True,
        "accent_color": "#ffffff",
        "pause_on_fullscreen": True,
        "attach_to_desktop": True,
        "demo_mode": False,
    }
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                default_cfg.update(json.load(f))
        except Exception:
            pass
    return default_cfg


def save_config(cfg: dict):
    try:
        with open(CONFIG_PATH, "w", encoding="utf-8") as f:
            json.dump(cfg, f, indent=2)
    except Exception:
        pass


class AuraWallApp:
    def __init__(self):
        self.config = load_config()
        self.running = True
        self.audio = AudioEngine(num_bands=48)
        self.media = MediaSyncEngine(
            music_folder=self.config.get("music_folder", "E:\\Songs"),
            now_playing_file=self.config.get("now_playing_file", "E:\\MusicBee\\AppData\\Tags.txt"),
        )
        self.host = DesktopWallpaperHost(
            html_path=HTML_PATH,
            attach_to_desktop=self.config.get("attach_to_desktop", True),
        )
        self.tray = AuraTray(
            config=self.config,
            on_config_change=self._handle_config_change,
            on_exit=self.shutdown,
        )
        self._media_state = {
            "playing": False,
            "title": "",
            "artist": "",
            "time": 0.0,
            "cue": None,
        }
        self._media_lock = threading.Lock()

    def _handle_config_change(self, new_cfg: dict):
        self.config = new_cfg
        self.media.music_folder = self.config.get("music_folder", "E:\\Songs")
        self.media.now_playing_file = self.config.get("now_playing_file", "E:\\MusicBee\\AppData\\Tags.txt")
        save_config(self.config)

    def _media_poll_loop(self):
        while self.running:
            state = self.media.poll()
            with self._media_lock:
                self._media_state = state
            time.sleep(0.15)

    def _render_push_loop(self):
        time.sleep(0.8)
        target_fps = max(24, min(60, int(self.config.get("fps", 60))))
        frame_interval = 1.0 / target_fps

        while self.running:
            loop_start = time.monotonic()

            if self.config.get("pause_on_fullscreen", True) and is_fullscreen_app_active():
                time.sleep(0.5)
                continue

            audio_state = self.audio.get_state()
            with self._media_lock:
                media_state = dict(self._media_state)

            payload = {
                "config": self.config,
                "audio": audio_state,
                "media": media_state,
            }
            safe_json = json.dumps(payload).replace("</", "<\\/")
            self.host.eval_js(f"window.updateAuraState({safe_json})")

            elapsed = time.monotonic() - loop_start
            sleep_for = frame_interval - elapsed
            if sleep_for > 0:
                time.sleep(sleep_for)

    def shutdown(self):
        self.running = False
        self.audio.stop()
        os._exit(0)

    def run(self):
        self.audio.start()
        self.tray.start()
        self.host.create()

        threading.Thread(target=self._media_poll_loop, daemon=True).start()
        threading.Thread(target=self._render_push_loop, daemon=True).start()

        self.host.start()


if __name__ == "__main__":
    app = AuraWallApp()
    app.run()