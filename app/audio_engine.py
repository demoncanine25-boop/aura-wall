import threading
import time
from typing import Dict, List
import numpy as np
import pyaudiowpatch as pyaudio


class AudioEngine:
    def __init__(self, num_bands: int = 48):
        self.num_bands = num_bands
        self._running = False
        self._thread = None
        self._lock = threading.Lock()
        self._spectrum: List[float] = [0.0] * num_bands
        self._bass: float = 0.0
        self._energy: float = 0.0

    def start(self):
        if self._running:
            return
        self._running = True
        self._thread = threading.Thread(target=self._capture_loop, daemon=True)
        self._thread.start()

    def stop(self):
        self._running = False

    def get_state(self) -> Dict:
        with self._lock:
            return {
                "spectrum": list(self._spectrum),
                "bass": round(self._bass, 3),
                "energy": round(self._energy, 3),
            }

    def _capture_loop(self):
        p = pyaudio.PyAudio()
        stream = None
        try:
            wasapi_info = p.get_host_api_info_by_type(pyaudio.paWASAPI)
            default_speakers = p.get_device_info_by_index(wasapi_info["defaultOutputDevice"])

            if not default_speakers["isLoopbackDevice"]:
                for loopback in p.get_loopback_device_info_generator():
                    if default_speakers["name"] in loopback["name"]:
                        default_speakers = loopback
                        break

            rate = int(default_speakers["defaultSampleRate"])
            channels = int(default_speakers["maxInputChannels"])
            chunk = 1024

            stream = p.open(
                format=pyaudio.paInt16,
                channels=channels,
                rate=rate,
                input=True,
                input_device_index=default_speakers["index"],
                frames_per_buffer=chunk,
            )

            window = np.hanning(chunk)
            freqs = np.fft.rfftfreq(chunk, d=1.0 / rate)
            # Logarithmic frequency edges from 30 Hz to 14 kHz
            band_edges = np.geomspace(30.0, min(14000.0, rate / 2.0), self.num_bands + 1)

            smooth_bands = np.zeros(self.num_bands, dtype=np.float32)

            while self._running:
                raw = stream.read(chunk, exception_on_overflow=False)
                samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
                if channels > 1:
                    samples = samples.reshape(-1, channels).mean(axis=1)

                if len(samples) != chunk:
                    continue

                fft_mag = np.abs(np.fft.rfft(samples * window)) / (chunk * 0.5)

                new_bands = np.zeros(self.num_bands, dtype=np.float32)
                for i in range(self.num_bands):
                    mask = (freqs >= band_edges[i]) & (freqs < band_edges[i + 1])
                    if np.any(mask):
                        val = float(np.mean(fft_mag[mask]))
                        # Boost higher frequencies slightly for visual balance
                        boost = 1.0 + (i / self.num_bands) * 1.8
                        new_bands[i] = min(1.0, val * 14.0 * boost)

                # Fast attack, smooth decay
                smooth_bands = np.where(
                    new_bands > smooth_bands,
                    smooth_bands * 0.35 + new_bands * 0.65,
                    smooth_bands * 0.82 + new_bands * 0.18,
                )

                bass_val = float(np.mean(smooth_bands[:5]))
                energy_val = float(np.mean(smooth_bands))

                with self._lock:
                    self._spectrum = [round(float(x), 3) for x in smooth_bands]
                    self._bass = min(1.0, bass_val * 1.25)
                    self._energy = min(1.0, energy_val * 1.3)

        except Exception:
            while self._running:
                time.sleep(0.2)
        finally:
            if stream:
                try:
                    stream.stop_stream()
                    stream.close()
                except Exception:
                    pass
            p.terminate()