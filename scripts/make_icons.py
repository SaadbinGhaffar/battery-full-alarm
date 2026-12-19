"""Draw every app icon from one SVG: the jelly tank with a bolt.

    python scripts/make_icons.py [output folder, default: the project]

Needs Pillow, and Chrome or Edge to rasterize. Colors match src/theme/index.js.
"""
import io
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BROWSERS = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    shutil.which('google-chrome') or '',
    shutil.which('chromium') or '',
]

# Same gooey outline as JellyTank.js, on a 100 x 100 grid.
BLOB = 'M47 4C64-1 80 9 90 24s10 30 3 47-24 28-42 26S13 90 5 72 2 41 12 25 31 8 47 4Z'
BOLT = 'M56.5 21.5 31 54.500 47.500 54.500 43 79 69 45 52.500 45Z'

DEFS = '''<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0.5" y2="1">
    <stop offset="0" stop-color="#2A1060"/><stop offset="0.55" stop-color="#57196B"/><stop offset="1" stop-color="#A03058"/>
  </linearGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="#FF9F38" stop-opacity="0.75"/><stop offset="0.55" stop-color="#FF7A3C" stop-opacity="0.35"/><stop offset="1" stop-color="#FF7A3C" stop-opacity="0"/></radialGradient>
  <linearGradient id="liquid" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFC04F"/><stop offset="0.45" stop-color="#FF9530"/><stop offset="1" stop-color="#EE5520"/>
  </linearGradient>
  <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFD57E"/><stop offset="0.5" stop-color="#FF8F3C"/><stop offset="1" stop-color="#E23F3A"/>
  </linearGradient>
  <linearGradient id="bolt" x1="0" y1="0" x2="0" y2="1"><stop offset="0.3" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFE7C2"/></linearGradient>
  <radialGradient id="rimlight"><stop offset="0.82" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0.5"/></radialGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2.2" stdDeviation="2" flood-color="#8A2400" flood-opacity="0.55"/></filter>
  <clipPath id="ball"><circle cx="50" cy="50" r="40"/></clipPath>
</defs>'''

BACKDROP = '''<rect width="1024" height="1024" fill="url(#sky)"/>
<path d="%(b)s" transform="translate(-330 -380) scale(9.500)" fill="#AE80FF" opacity="0.2"/>
<path d="%(b)s" transform="translate(560 480) scale(8.500)" fill="#FF5E8E" opacity="0.24"/>
<path d="%(b)s" transform="translate(-300 640) scale(7)" fill="#AE80FF" opacity="0.22"/>''' % {'b': BLOB}

# The tank on a 100 x 100 grid.
TANK = f'''<path d="{BLOB}" fill="url(#rim)" transform="translate(-1.500 -1.500) scale(1.030)"/>
<path d="M14.500 24.500C21 14.500 32 8.500 45 6.800" stroke="#FFF" stroke-opacity="0.55" stroke-width="2.200" stroke-linecap="round" fill="none"/>
<circle cx="50" cy="50" r="40" fill="#35115F"/>
<g clip-path="url(#ball)">
  <path d="M5 37C20 27 33 29 50 35S82 41 96 31V96H5Z" fill="#E2682E"/>
  <path d="M5 35C20 43 34 43 50 37S80 29 96 38V96H5Z" fill="url(#liquid)"/>
  <circle cx="27" cy="66" r="3.200" fill="#FFF" opacity="0.5"/><circle cx="73" cy="71" r="2.400" fill="#FFF" opacity="0.5"/><circle cx="34" cy="78" r="2" fill="#FFF" opacity="0.4"/>
</g>
<circle cx="50" cy="50" r="40" fill="url(#rimlight)"/>
<path d="{BOLT}" fill="url(#bolt)" stroke="url(#bolt)" stroke-width="8" stroke-linejoin="round" filter="url(#soft)"/>
<path d="M17 41A34 34 0 0 1 32.500 21" stroke="#FFF" stroke-opacity="0.9" stroke-width="5.500" stroke-linecap="round" fill="none"/>
<path d="M41.500 17.200A34 34 0 0 1 43.200 16.700" stroke="#FFF" stroke-opacity="0.9" stroke-width="5.500" stroke-linecap="round" fill="none"/>'''

# One flat color with the bolt and reflection cut out (themed and status-bar icons).
FLAT = f'''<mask id="cut"><rect width="100" height="100" fill="#FFF"/>
<path d="{BOLT}" fill="#000" stroke="#000" stroke-width="%(bolt)s" stroke-linejoin="round"/>%(shine)s</mask>
<path d="{BLOB}" fill="#FFF" mask="url(#cut)"/>'''
SHINE = '<path d="M14 42A37 37 0 0 1 32 18" stroke="#000" stroke-width="5.500" stroke-linecap="round" fill="none"/>'


def centered(art, width):
    """Place 100-unit art `width` px wide in the middle of the 1024 canvas."""
    edge = (1024 - width) / 2
    return f'<g transform="translate({edge} {edge}) scale({width / 100})">{art}</g>'


def halo(width):
    return f'<circle cx="512" cy="540" r="{width / 2}" fill="url(#glow)"/>'


# Android only guarantees the middle 61% (626 px) of adaptive icon layers.
FULL = BACKDROP + halo(1080) + centered(TANK, 790)
ICONS = {
    'assets/icon.png': (FULL, 1024, False),
    'store/icon-512.png': (FULL, 512, False),
    'assets/favicon.png': (FULL, 96, False),
    'assets/android-icon-background.png': (BACKDROP + halo(820), 1024, False),
    'assets/android-icon-foreground.png': (centered(TANK, 570), 1024, True),
    'assets/android-icon-monochrome.png': (centered(FLAT % {'bolt': 7, 'shine': SHINE}, 560), 1024, True),
    'assets/splash-icon.png': (centered(TANK, 800), 1024, True),
    'assets/notification-icon.png': (centered(FLAT % {'bolt': 5, 'shine': ''}, 900), 96, True),
}


def render(browser, art, folder):
    page, shot = folder / 'icon.html', folder / 'icon.png'
    page.write_text(
        '<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" '
        f'style="display:block">{DEFS}{art}</svg>', encoding='utf8')
    shot.unlink(missing_ok=True)
    subprocess.run([
        browser, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--user-data-dir={folder / "profile"}',
        '--default-background-color=00000000', '--force-device-scale-factor=1', '--window-size=1024,1200',
        f'--screenshot={shot}', page.as_uri(),
    ], check=True, capture_output=True, timeout=90)
    return Image.open(io.BytesIO(shot.read_bytes())).convert('RGBA').crop((0, 0, 1024, 1024))


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT
    browser = next((b for b in BROWSERS if b and Path(b).exists()), None)
    if not browser:
        sys.exit('Chrome or Edge is needed to draw the icons.')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        for name, (art, size, transparent) in ICONS.items():
            image = render(browser, art, Path(tmp))
            if not transparent:
                image = image.convert('RGB')
            if size != 1024:
                image = image.resize((size, size), Image.LANCZOS)
            target = out / name
            target.parent.mkdir(parents=True, exist_ok=True)
            image.save(target, optimize=True)
            print(name, image.size)


if __name__ == '__main__':
    main()
