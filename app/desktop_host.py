import ctypes
from ctypes import wintypes
import threading
import time
import webview

user32 = ctypes.windll.user32

EnumWindowsProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

SWP_NOACTIVATE = 0x0010
SWP_SHOWWINDOW = 0x0040
GWL_STYLE = -16
WS_CHILD = 0x40000000
WS_POPUP = 0x80000000


def _get_workerw_hwnd() -> int:
    """Finds the WorkerW handle behind Windows desktop icons if available."""
    progman = user32.FindWindowW("Progman", None)
    if not progman:
        return 0

    result = ctypes.c_ulong()
    user32.SendMessageTimeoutW(progman, 0x052C, 0, 0, 0x0000, 1000, ctypes.byref(result))

    workerw_target = 0

    def enum_windows_cb(hwnd, _lparam):
        nonlocal workerw_target
        shell_view = user32.FindWindowExW(hwnd, 0, "SHELLDLL_DefView", None)
        if shell_view:
            workerw_target = user32.FindWindowExW(0, hwnd, "WorkerW", None)
            return False
        return True

    user32.EnumWindows(EnumWindowsProc(enum_windows_cb), 0)
    return workerw_target


def is_fullscreen_app_active() -> bool:
    """Returns True if a non-desktop foreground window covers the entire screen."""
    fg = user32.GetForegroundWindow()
    if not fg:
        return False

    class_buf = ctypes.create_unicode_buffer(256)
    user32.GetClassNameW(fg, class_buf, 256)
    if class_buf.value in ("Progman", "WorkerW", "Shell_TrayWnd"):
        return False

    rect = wintypes.RECT()
    if not user32.GetWindowRect(fg, ctypes.byref(rect)):
        return False

    screen_w = user32.GetSystemMetrics(0)
    screen_h = user32.GetSystemMetrics(1)
    width = rect.right - rect.left
    height = rect.bottom - rect.top
    return width >= screen_w and height >= screen_h


class DesktopWallpaperHost:
    def __init__(self, html_path: str, api_bridge=None, attach_to_desktop: bool = True):
        self.html_path = html_path
        self.api_bridge = api_bridge
        self.attach_to_desktop = attach_to_desktop
        self.window = None
        self._embedded = False

    def create(self):
        screen_w = user32.GetSystemMetrics(0)
        screen_h = user32.GetSystemMetrics(1)

        self.window = webview.create_window(
            title="AuraWall",
            url=self.html_path,
            x=0,
            y=0,
            width=screen_w,
            height=screen_h,
            frameless=True,
            easy_drag=False,
            js_api=self.api_bridge,
        )
        if self.attach_to_desktop:
            self.window.events.shown += self._on_shown

    def _on_shown(self):
        threading.Thread(target=self._attach_to_desktop, daemon=True).start()

    def _attach_to_desktop(self):
        time.sleep(0.5)
        workerw = _get_workerw_hwnd()
        hwnd = user32.FindWindowW(None, "AuraWall")
        if not workerw or not hwnd:
            print("[AuraWall] WorkerW not found; keeping standalone frameless window.")
            return

        screen_w = user32.GetSystemMetrics(0)
        screen_h = user32.GetSystemMetrics(1)

        style = user32.GetWindowLongW(hwnd, GWL_STYLE)
        style = (style & ~WS_POPUP) | WS_CHILD
        user32.SetWindowLongW(hwnd, GWL_STYLE, style)
        user32.SetParent(hwnd, workerw)
        user32.SetWindowPos(
            hwnd,
            0,
            0,
            0,
            screen_w,
            screen_h,
            SWP_NOACTIVATE | SWP_SHOWWINDOW,
        )
        self._embedded = True

    def eval_js(self, script: str):
        if self.window:
            try:
                self.window.evaluate_js(script)
            except Exception:
                pass

    def start(self):
        webview.start(debug=False)