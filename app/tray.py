import os
import threading
import webbrowser
import pystray
from PIL import Image, ImageDraw


def _create_tray_icon() -> Image.Image:
    img = Image.new("RGBA", (64, 64), (10, 12, 18, 255))
    draw = ImageDraw.Draw(img)
    draw.ellipse((10, 10, 54, 54), outline=(255, 255, 255, 255), width=4)
    draw.ellipse((24, 24, 40, 40), fill=(255, 255, 255, 255))
    return img


class AuraTray:
    def __init__(self, config: dict, on_config_change=None, on_exit=None):
        self.config = config
        self.on_config_change = on_config_change
        self.on_exit = on_exit
        self.icon = None
        self._thread = None

    def _notify(self):
        if callable(self.on_config_change):
            self.on_config_change(self.config)

    def _set_value(self, key: str, value):
        def _handler(icon, item):
            self.config[key] = value
            self._notify()
            if icon:
                icon.update_menu()
        return _handler

    def _toggle_bool(self, key: str):
        def _handler(icon, item):
            self.config[key] = not bool(self.config.get(key, False))
            self._notify()
            if icon:
                icon.update_menu()
        return _handler

    def _is_checked(self, key: str, expected):
        def _check(item):
            return self.config.get(key) == expected
        return _check

    def _is_bool_checked(self, key: str, default: bool = False):
        def _check(item):
            return bool(self.config.get(key, default))
        return _check

    def _open_spotify(self, icon, item):
        url = "https://open.spotify.com"

        def _launch():
            try:
                if os.name == "nt" and hasattr(os, "startfile"):
                    os.startfile(url)
                    return
            except Exception:
                pass

            try:
                webbrowser.open_new_tab(url)
            except Exception:
                pass

        threading.Thread(target=_launch, daemon=True).start()

    def _exit_app(self, icon, item):
        if icon:
            icon.stop()
        if callable(self.on_exit):
            self.on_exit()

    def build_menu(self) -> pystray.Menu:
        return pystray.Menu(
            pystray.MenuItem("Open Spotify", self._open_spotify),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem(
                "Visualizer Style",
                pystray.Menu(
                    pystray.MenuItem(
                        "Radial",
                        self._set_value("visualizer_style", "radial"),
                        checked=self._is_checked("visualizer_style", "radial"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Plasma",
                        self._set_value("visualizer_style", "plasma"),
                        checked=self._is_checked("visualizer_style", "plasma"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Bars",
                        self._set_value("visualizer_style", "bars"),
                        checked=self._is_checked("visualizer_style", "bars"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Wave",
                        self._set_value("visualizer_style", "wave"),
                        checked=self._is_checked("visualizer_style", "wave"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Rings",
                        self._set_value("visualizer_style", "rings"),
                        checked=self._is_checked("visualizer_style", "rings"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Mirror",
                        self._set_value("visualizer_style", "mirror"),
                        checked=self._is_checked("visualizer_style", "mirror"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Spiral",
                        self._set_value("visualizer_style", "spiral"),
                        checked=self._is_checked("visualizer_style", "spiral"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Horizon",
                        self._set_value("visualizer_style", "horizon"),
                        checked=self._is_checked("visualizer_style", "horizon"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Dots",
                        self._set_value("visualizer_style", "dots"),
                        checked=self._is_checked("visualizer_style", "dots"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Vinyl",
                        self._set_value("visualizer_style", "vinyl"),
                        checked=self._is_checked("visualizer_style", "vinyl"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Tunnel",
                        self._set_value("visualizer_style", "tunnel"),
                        checked=self._is_checked("visualizer_style", "tunnel"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "DNA",
                        self._set_value("visualizer_style", "dna"),
                        checked=self._is_checked("visualizer_style", "dna"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Word Ring",
                        self._set_value("visualizer_style", "word_ring"),
                        checked=self._is_checked("visualizer_style", "word_ring"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Word Wave",
                        self._set_value("visualizer_style", "word_wave"),
                        checked=self._is_checked("visualizer_style", "word_wave"),
                        radio=True,
                    ),
                ),
            ),
            pystray.MenuItem(
                "Background Style",
                pystray.Menu(
                    pystray.MenuItem(
                        "Nebula & Stars",
                        self._set_value("background_style", "default"),
                        checked=self._is_checked("background_style", "default"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Grid Horizon",
                        self._set_value("background_style", "grid"),
                        checked=self._is_checked("background_style", "grid"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Bokeh Orbs",
                        self._set_value("background_style", "bokeh"),
                        checked=self._is_checked("background_style", "bokeh"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Minimal Dark",
                        self._set_value("background_style", "minimal_dark"),
                        checked=self._is_checked("background_style", "minimal_dark"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Retro Horizon",
                        self._set_value("background_style", "retro_horizon"),
                        checked=self._is_checked("background_style", "retro_horizon"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Rain",
                        self._set_value("background_style", "rain"),
                        checked=self._is_checked("background_style", "rain"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Star Web",
                        self._set_value("background_style", "star_web"),
                        checked=self._is_checked("background_style", "star_web"),
                        radio=True,
                    ),
                ),
            ),
            pystray.MenuItem(
                "Lyric Style",
                pystray.Menu(
                    pystray.MenuItem(
                        "Constellation",
                        self._set_value("lyric_style", "constellation"),
                        checked=self._is_checked("lyric_style", "constellation"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Kinetic",
                        self._set_value("lyric_style", "kinetic"),
                        checked=self._is_checked("lyric_style", "kinetic"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Minimalist",
                        self._set_value("lyric_style", "minimalist"),
                        checked=self._is_checked("lyric_style", "minimalist"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Typewriter",
                        self._set_value("lyric_style", "typewriter"),
                        checked=self._is_checked("lyric_style", "typewriter"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Karaoke",
                        self._set_value("lyric_style", "karaoke"),
                        checked=self._is_checked("lyric_style", "karaoke"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Drift",
                        self._set_value("lyric_style", "drift"),
                        checked=self._is_checked("lyric_style", "drift"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Spotlight",
                        self._set_value("lyric_style", "spotlight"),
                        checked=self._is_checked("lyric_style", "spotlight"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Split",
                        self._set_value("lyric_style", "split"),
                        checked=self._is_checked("lyric_style", "split"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Pulse Wave",
                        self._set_value("lyric_style", "pulse_wave"),
                        checked=self._is_checked("lyric_style", "pulse_wave"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Outline",
                        self._set_value("lyric_style", "outline"),
                        checked=self._is_checked("lyric_style", "outline"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Blur Focus",
                        self._set_value("lyric_style", "blur_focus"),
                        checked=self._is_checked("lyric_style", "blur_focus"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Teleprompter",
                        self._set_value("lyric_style", "teleprompter"),
                        checked=self._is_checked("lyric_style", "teleprompter"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Glitch",
                        self._set_value("lyric_style", "glitch"),
                        checked=self._is_checked("lyric_style", "glitch"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Orbit Text",
                        self._set_value("lyric_style", "orbit_text"),
                        checked=self._is_checked("lyric_style", "orbit_text"),
                        radio=True,
                    ),
                ),
            ),
            pystray.MenuItem(
                "Lightning Style",
                pystray.Menu(
                    pystray.MenuItem(
                        "Neon",
                        self._set_value("lightning_style", "neon"),
                        checked=self._is_checked("lightning_style", "neon"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Arc",
                        self._set_value("lightning_style", "arc"),
                        checked=self._is_checked("lightning_style", "arc"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Aurora",
                        self._set_value("lightning_style", "aurora"),
                        checked=self._is_checked("lightning_style", "aurora"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Pulse",
                        self._set_value("lightning_style", "pulse"),
                        checked=self._is_checked("lightning_style", "pulse"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Laser",
                        self._set_value("lightning_style", "laser"),
                        checked=self._is_checked("lightning_style", "laser"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Brackets",
                        self._set_value("lightning_style", "brackets"),
                        checked=self._is_checked("lightning_style", "brackets"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Chase",
                        self._set_value("lightning_style", "chase"),
                        checked=self._is_checked("lightning_style", "chase"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Comet",
                        self._set_value("lightning_style", "comet"),
                        checked=self._is_checked("lightning_style", "comet"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Heartbeat",
                        self._set_value("lightning_style", "heartbeat"),
                        checked=self._is_checked("lightning_style", "heartbeat"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Double Frame",
                        self._set_value("lightning_style", "double_frame"),
                        checked=self._is_checked("lightning_style", "double_frame"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Starfall",
                        self._set_value("lightning_style", "starfall"),
                        checked=self._is_checked("lightning_style", "starfall"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Prism",
                        self._set_value("lightning_style", "prism"),
                        checked=self._is_checked("lightning_style", "prism"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Wave Border",
                        self._set_value("lightning_style", "wave_border"),
                        checked=self._is_checked("lightning_style", "wave_border"),
                        radio=True,
                    ),
                ),
            ),
            pystray.MenuItem(
                "Accent Color",
                pystray.Menu(
                    pystray.MenuItem(
                        "Pure White",
                        self._set_value("accent_color", "#ffffff"),
                        checked=self._is_checked("accent_color", "#ffffff"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Crimson",
                        self._set_value("accent_color", "#ff3b5c"),
                        checked=self._is_checked("accent_color", "#ff3b5c"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Electric Cyan",
                        self._set_value("accent_color", "#00e5ff"),
                        checked=self._is_checked("accent_color", "#00e5ff"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Violet Pulse",
                        self._set_value("accent_color", "#b46cff"),
                        checked=self._is_checked("accent_color", "#b46cff"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Amber Gold",
                        self._set_value("accent_color", "#ffaa00"),
                        checked=self._is_checked("accent_color", "#ffaa00"),
                        radio=True,
                    ),
                    pystray.MenuItem(
                        "Emerald",
                        self._set_value("accent_color", "#00e676"),
                        checked=self._is_checked("accent_color", "#00e676"),
                        radio=True,
                    ),
                ),
            ),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem(
                "Edge Lightning",
                self._toggle_bool("edge_lightning"),
                checked=self._is_bool_checked("edge_lightning", True),
            ),
            pystray.MenuItem(
                "Pause on Fullscreen",
                self._toggle_bool("pause_on_fullscreen"),
                checked=self._is_bool_checked("pause_on_fullscreen", True),
            ),
            pystray.MenuItem(
                "Demo Preview Mode",
                self._toggle_bool("demo_mode"),
                checked=self._is_bool_checked("demo_mode", False),
            ),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("Exit AuraWall", self._exit_app),
        )

    def _run_tray(self):
        self.icon = pystray.Icon(
            "AuraWall",
            icon=_create_tray_icon(),
            title="AuraWall",
            menu=self.build_menu(),
        )
        self.icon.run()

    def start(self):
        if self._thread and self._thread.is_alive():
            return
        self._thread = threading.Thread(target=self._run_tray, daemon=True)
        self._thread.start()