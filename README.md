





# AuraWall

Take your music experience to next level with added live lyrics , backgrounds , lightnings and audio visualizers . system-tray controls, and **Spotify Web API** playback integration—allowing users to skip MusicBee setup and local music folders out of the box while still supporting local/fallback modes.

## Preview & Setup Screenshots

<p align="center">
  <img src="assets/1.PNG" width="210" alt="AuraWall Preview 1" />
  <img src="assets/2.PNG" width="210" alt="AuraWall Preview 2" />
  <img src="assets/3.PNG" width="210" alt="AuraWall Preview 3" />
  <img src="assets/4.PNG" width="210" alt="AuraWall Preview 4" />
</p>

https://github.com/user-attachments/assets/f6e93dbe-1e19-4b55-ba51-1db71974c0fb

## Features

  * **Background (`web/js/background.js`):** Nebula & Stars, Grid Horizon, Bokeh Orbs, Minimal Dark, Retro Horizon, Rain, and Star Web, plus custom image support (`js/bg.jpg`) with drift, bass pulse, dark overlay, cursor parallax, and pointer/click ripples.
  * **Visualizer (`web/js/visualizer.js`):** Radial, Plasma, Bars, Wave, Rings, Mirror, Spiral, Horizon, Dots, Vinyl, Tunnel, DNA, Word Ring, and Word Wave.
  * **Lyrics (`web/js/lyrics.js`):** Constellation, Kinetic, Minimalist, Typewriter, Karaoke, Drift, Spotlight, Split, Pulse Wave, Outline, Blur Focus, Teleprompter, Glitch, and Orbit Text.
  * **Edge Lightning (`web/js/lightning.js`):** Neon, Arc, Aurora, Pulse, Laser, Brackets, Chase, Comet, Heartbeat, Double Frame, Starfall, Prism, and Wave Border.
* **System Tray Controls (`app/tray.py`):** Switch visualizer, background, lyric, and lightning styles live, pick accent colors, toggle Edge Lightning, Pause on Fullscreen, and Demo Preview Mode, or launch `https://open.spotify.com`.
* **Spotify Integration (`app/spotify_client.py`):** OAuth 2.0 loopback authentication (`http://127.0.0.1:8765/callback`), automatic token refresh, interpolated playback progress, and beat-paced motion without needing a local audio library.

## Quick Start & Running Commands

### 1. Install Dependencies
Open Command Prompt or PowerShell in the `aura-wall` project folder and install the required Python packages:

`pip install -r requirements.txt`

### 2. Start

`cd aura-wall`
`venv\Scripts\activate`
`python -m app.main`

## Spotify Setup (Skip MusicBee & Local Songs Folder)

1. Open the **Spotify Developer Dashboard** and create a new app with **Web API** enabled.
2. Add `http://127.0.0.1:8765/callback` to **Redirect URIs** and save your app settings.
3. Copy your **Client ID** (and **Client Secret**, if used) into `config.json` under `"spotify"`.
4. Run the one-time authorization command in your project root:

```bash
python -c "import os, json; from app.spotify_client import SpotifyClient; base = os.getcwd(); cfg = json.load(open('config.json', encoding='utf-8-sig')); print('Auth OK:', SpotifyClient(cfg, base).authorize_interactive())"
