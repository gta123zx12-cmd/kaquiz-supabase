"""Render KaQuiz's product-grounded Arcade Edition promo.

python scripts/promo_video.py --preview
python scripts/promo_video.py

Uses locally installed Playwright/Chromium, Pillow, NumPy and imageio-ffmpeg.
Fonts and pixel sprites are read from the application, not substituted.
"""
import argparse
import base64
import io
import json
import re
import subprocess
import wave
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "promo"
W, H, FPS, SECONDS = 1080, 1920, 60, 20
BEAT = 0.4  # 150 BPM; precisely 24 frames per beat at 60 fps.
CUTS = [0, 2, 4.4, 6.4, 8.4, 10.8, 12.8, 15.2, 17.2, 20]


def application_assets():
    css_files = list((ROOT / ".next" / "static").rglob("*.css"))
    faces = []
    for file in css_files:
        css = file.read_text(encoding="utf-8")
        for match in re.finditer(r"@font-face\{[^}]+\}", css):
            face = match.group()
            if "IBM Plex Sans Thai" not in face and "Press Start 2P" not in face:
                continue
            url = re.search(r"url\(([^)]+)\)", face)
            if not url:
                continue
            path = (file.parent / url.group(1).strip('\"\'')).resolve()
            if not path.exists():
                continue
            encoded = base64.b64encode(path.read_bytes()).decode()
            faces.append(face.replace(url.group(), f'url("data:font/woff2;base64,{encoded}")'))
        if faces:
            break
    if not faces:
        raise RuntimeError("Build/dev font assets missing. Run Next.js dev before rendering.")
    source = (ROOT / "src" / "components" / "arcade-sprite.tsx").read_text(encoding="utf-8")
    palette = dict(re.findall(r'(\w): "(#[0-9a-f]+)"', source))
    sprites = {}
    for name in ("BOT", "TROPHY"):
        rows = re.findall(r'"([.A-Z]+)"', re.search(rf"const {name} = \[(.*?)\];", source, re.S).group(1))
        rects = "".join(f'<rect x="{x}" y="{y}" width="1" height="1" fill="{palette[ch]}"/>'
                        for y, row in enumerate(rows) for x, ch in enumerate(row) if ch in palette)
        sprites[name] = f'<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">{rects}</svg>'
    return "\n".join(faces), sprites


def build_html():
    fonts, sprites = application_assets()
    html = (ROOT / "scripts" / "promo-storyboard.html").read_text(encoding="utf-8")
    return html.replace("/* APP_FONTS */", fonts).replace("{{BOT}}", sprites["BOT"]).replace("{{TROPHY}}", sprites["TROPHY"])


def audio():
    """Original layered arcade/electro cue, percussion + stereo arps + cut foley."""
    sr = 48000
    total = sr * SECONDS
    mix = np.zeros((total, 2), dtype=np.float64)
    rng = np.random.default_rng(2026)

    def add(start, signal, gain=1, pan=0):
        offset = round(start * sr)
        if offset < 0:
            signal = signal[-offset:]
            offset = 0
        n = min(len(signal), total - offset)
        if n > 0:
            mix[offset:offset+n, 0] += signal[:n] * gain * (1 - pan * .35)
            mix[offset:offset+n, 1] += signal[:n] * gain * (1 + pan * .35)

    def note(freq, duration, wave_type="pulse"):
        t = np.arange(round(duration * sr)) / sr
        phase = t * freq
        if wave_type == "bass":
            tone = np.sin(2*np.pi*phase) + .24*np.sin(4*np.pi*phase)
        else:
            # Band-limited harmonics avoid harsh square-wave aliasing.
            tone = sum(np.sin(2*np.pi*k*phase)/k for k in (1, 3, 5, 7)) * .6
        env = np.minimum(t/.008, 1) * np.minimum((duration-t)/.045, 1) * np.exp(-t*2.5)
        return tone * np.clip(env, 0, 1)

    roots = [130.81, 103.83, 155.56, 116.54]  # C minor / Ab / Eb / Bb
    for beat in range(50):
        start = beat * BEAT
        t = np.arange(round(.27 * sr)) / sr
        phase = 49*t + (150/28)*(1 - np.exp(-28*t))
        kick = np.sin(2*np.pi*phase)*np.exp(-t*17)
        kick += rng.normal(0, .10, len(t))*np.exp(-t*180)
        add(start, kick, .67)
        if beat % 2:
            n = round(.15*sr); tt = np.arange(n)/sr
            noise = rng.normal(0, 1, n)
            noise -= np.convolve(noise, np.ones(11)/11, mode="same")
            add(start, noise*np.exp(-tt*30) + .3*np.sin(2*np.pi*185*tt)*np.exp(-tt*35), .19)
        for half in (0, .5):
            n = round(.055*sr); tt = np.arange(n)/sr
            noise = rng.normal(0, 1, n)
            noise -= np.convolve(noise, np.ones(7)/7, mode="same")
            add(start+half*BEAT, noise*np.exp(-tt*90), .07, (-1)**beat*.5)
        root = roots[(beat//8) % 4]
        for off in (0, .5):
            add(start+off*BEAT, note(root/2, .18, "bass"), .30)
        for step in range(4):
            semitone = [0, 7, 12, 15, 12, 7, 19, 15][(beat*4+step)%8]
            melody = note(root*2*2**(semitone/12), .12)
            add(start+step*.1, melody, .065, (-1)**step*.65)
            add(start+step*.1+.20, melody, .017, -(-1)**step*.65)
    # Short accents on cuts; no long swooshes for the locked-camera edit.
    for cut in CUTS[:-1]:
        t = np.arange(round(.25*sr))/sr
        add(cut, np.sin(2*np.pi*(52*t+3*(1-np.exp(-t*20))))*np.exp(-t*15), .40)
        add(cut+.015, note(1046.5, .075), .09, .3)
    for click in (2.8, 5.76, 7.76, 9.52, 14.2, 18.4):
        add(click, note(783.99, .045), .09)
    for success in (3.36, 6.0, 8.0, 10.0, 12.0, 14.6):
        add(success, note(1046.5, .085), .055, -.25)
        add(success+.08, note(1318.5, .12), .055, .25)
    # Resolve rather than abruptly cut off a loop.
    end = round(19.6*sr)
    mix[end:] *= np.linspace(1, 0, total-end)[:, None]
    mix = np.tanh(mix*1.4)
    mix *= .91 / max(np.max(np.abs(mix)), .001)
    return (mix*32767).astype("<i2")


def preview(page, directory):
    times = [.35, 1.3, 3.3, 5.4, 7.4, 9.6, 11.8, 14.1, 16.1, 18.8]
    images = []
    for t in times:
        page.evaluate("t => window.renderAt(t)", t)
        png = page.screenshot(type="png")
        im = Image.open(io.BytesIO(png)).convert("RGB")
        im.save(directory / f"scene-{t:04.1f}.jpg", quality=92)
        if t == 18.8:
            im.save(OUT / "kaquiz-promo-poster.jpg", quality=94)
        thumb = im.resize((270, 480))
        images.append(thumb)
    sheet = Image.new("RGB", (270*5, 520*2), "#211543")
    d = ImageDraw.Draw(sheet)
    for i, (t, im) in enumerate(zip(times, images)):
        x, y = (i%5)*270, (i//5)*520
        sheet.paste(im, (x, y))
        d.text((x+15, y+490), f"{t:.2f}s", fill="#fff9e7")
    sheet.save(directory / "storyboard.jpg", quality=94)
    sheet.save(OUT / "kaquiz-promo-storyboard.jpg", quality=94)
    action_sheet = Image.new("RGB", (1080, 9*420), "#211543")
    ad = ImageDraw.Draw(action_sheet)
    for scene, (start, end) in enumerate(zip(CUTS, CUTS[1:])):
        for stage, local in enumerate((.15, .7, 1.2, 1.7)):
            t = min(start+local, end-.05)
            page.evaluate("t => window.renderAt(t)", t)
            frame = Image.open(io.BytesIO(page.screenshot(type="png"))).convert("RGB")
            crop = frame.crop((50, 730, 1030, 1650)) if scene not in (0, 8) else frame.crop((50,350,1030,1600))
            crop.thumbnail((270,390))
            x, y = stage*270, scene*420
            action_sheet.paste(crop, (x,y))
            ad.text((x+8,y+395),f"Scene {scene} / {t:.2f}s",fill="white")
    action_sheet.save(directory / "actions.jpg", quality=93)
    return times


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview", action="store_true")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    review = OUT / "review"
    review.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
        page.set_content(build_html(), wait_until="load")
        page.evaluate("async () => { await document.fonts.ready; }")
        checks = page.evaluate("() => ({thai:document.fonts.check('700 60px \"IBM Plex Sans Thai\"'),pixel:document.fonts.check('40px \"Press Start 2P\"')})")
        if not all(checks.values()):
            raise RuntimeError(f"Fonts failed: {checks}")
        preview(page, review)
        # Check every scene's readable settled state against its own boxes.
        findings = []
        for a, b in zip(CUTS, CUTS[1:]):
            page.evaluate("t => window.renderAt(t)", (a+b)/2)
            findings.extend(page.evaluate("() => [...document.querySelectorAll('.scene.active [data-check]')].filter(e=>e.scrollWidth>e.clientWidth+2 || e.scrollHeight>e.clientHeight+2).map(e=>e.textContent.trim())"))
        if findings:
            raise RuntimeError(f"Layout overflow: {findings}")
        print("Application fonts loaded; scene layout checks passed.", flush=True)
        if args.preview:
            browser.close()
            return
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
        silent = review / "silent.mp4"
        cmd = [ffmpeg, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
               "-r", str(FPS), "-i", "-", "-an", "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-pix_fmt", "yuv420p", str(silent)]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        previous = None
        frame_stats = []
        transition_thumbs = []
        try:
            for i in range(FPS*SECONDS):
                t = i/FPS
                page.evaluate("t => window.renderAt(t)", t)
                frame = np.asarray(Image.open(io.BytesIO(page.screenshot(type="png"))).convert("RGB"))
                distance = min(abs(t-cut) for cut in CUTS[1:-1])
                # No cross-scene ghosting: clean beat cuts keep camera orientation stable.
                previous = frame
                frame_stats.append(float(frame.std()))
                if distance < .10 and i%3 == 0:
                    transition_thumbs.append((t, Image.fromarray(frame).resize((135, 240))))
                proc.stdin.write(frame.tobytes())
                if i%120 == 0:
                    print(f"Rendered {i}/{FPS*SECONDS}: {t:.1f}s", flush=True)
        finally:
            proc.stdin.close()
            proc.wait()
            browser.close()
        if proc.returncode:
            raise RuntimeError("Video encoder failed")
        # Decode every delivered frame after mux, not only the sampled stills.
        wav = review / "soundtrack.wav"
        with wave.open(str(wav), "wb") as f:
            f.setnchannels(2); f.setsampwidth(2); f.setframerate(48000)
            f.writeframes(audio().tobytes())
        output = OUT / "kaquiz-promo-20s.mp4"
        subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(silent), "-i", str(wav), "-c:v", "copy", "-c:a", "aac",
                        "-b:a", "192k", "-t", "20", "-movflags", "+faststart", str(output)], check=True)
        subprocess.run([ffmpeg, "-v", "error", "-i", str(output), "-f", "null", "-"], check=True)
        cols = 12
        rows = (len(transition_thumbs)+cols-1)//cols
        sheet = Image.new("RGB", (cols*135, rows*264), "#211543")
        d = ImageDraw.Draw(sheet)
        for i, (t, image) in enumerate(transition_thumbs):
            x, y = i%cols*135, i//cols*264
            sheet.paste(image, (x,y)); d.text((x+5,y+244), f"{t:.3f}", fill="white")
        sheet.save(review / "transitions.jpg", quality=92)
        report = {"frames": FPS*SECONDS, "fps": FPS, "duration": SECONDS, "size": [W,H], "bpm": 150,
                  "fonts": checks, "overflow": findings, "min_frame_std": min(frame_stats), "decode": "passed",
                  "visual_review": "Scene stills and transition contact sheets; all-frame decode and layout checks."}
        (review / "validation.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        silent.unlink()
        print(f"DONE: {output}", flush=True)


if __name__ == "__main__":
    main()
