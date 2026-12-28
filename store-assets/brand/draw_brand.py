"""Makes the ZEY Drive icons and Play feature graphics from mark.svg and mark-mono.svg (1024 x 1024, the
wheel is a circle of radius 400 around the centre).

Run from the repo root (needs Google Chrome, `pip install playwright pillow`,
and `npm install` done in zey-drive-mobile for the font):
    python store-assets/brand/draw_brand.py

It also writes the logo files of the app (zey-drive-mobile/assets) and the website (zey-drive-fe).
"""
import base64, io, re, shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
MOBILE, WEB = REPO / "zey-drive-mobile/assets", REPO / "zey-drive-fe"
FONTS = REPO / "zey-drive-mobile/node_modules/@expo-google-fonts/noto-sans-ethiopic"
NAVY, YELLOW = ("#16244A", "#0A1124"), "#FFC81F"
LAUNCH = (0x0F, 0x19, 0x30)  # #0F1930: launch screens, also in app.json, SplashScreen.tsx and manifest.json
MARK, MONO = (re.sub(r"^<svg[^>]*>|</svg>\s*$", "", (HERE / f).read_text(encoding="utf8")) for f in ("mark.svg", "mark-mono.svg"))
TEXT = {
    "en": ("ZEY Drive", 78, "ዜይ ድራይቭ", ("Ethiopian driving theory", "learning app"), 31),
    "am": ("ዜይ ድራይቭ", 72, "ZEY Drive", ("የኢትዮጵያ የመንጃ ፈቃድ", "የንድፈ ሐሳብ መማሪያ መተግበሪያ"), 29),
    # second choice: "Ethiopian driving licence exam preparation" in Amharic under either name (owner's wording)
    "en-2": ("ZEY Drive", 78, "ዜይ ድራይቭ", ("የኢትዮጵያ መንጃ ፈቃድ", "ፈተና ዝግጅት"), 34),
    "am-2": ("ዜይ ድራይቭ", 72, "ZEY Drive", ("የኢትዮጵያ መንጃ ፈቃድ", "ፈተና ዝግጅት"), 34),
}


def placed(body, scale, cx=512, cy=512, style=""):
    return f'<g transform="translate({cx-512*scale:.2f} {cy-512*scale:.2f}) scale({scale})" style="{style}">{body}</g>'


def svg(w, h, body, bg=None):
    fill = (f'<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg[0]}"/>'
            f'<stop offset="1" stop-color="{bg[1]}"/></linearGradient></defs><rect width="{w}" height="{h}" fill="url(#bg)"/>') if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{fill}{body}</svg>'


def feature(lang):
    big, size, small, lines, ls = TEXT[lang]
    return svg(1024, 500, placed(MARK, .54, 762, 250) + f'''<g font-family="Z" fill="#FFFFFF">
      <text x="72" y="178" font-weight="800" font-size="{size}">{big}</text>
      <text x="74" y="234" font-weight="600" font-size="37" fill="{YELLOW}">{small}</text>
      <text x="74" y="306" font-weight="600" font-size="{ls}">{lines[0]}</text>
      <text x="74" y="350" font-weight="600" font-size="{ls}">{lines[1]}</text></g>''', NAVY)


# The wheel is 800 of 1024 wide at scale 1. Store and website pictures fill more of the square than the
# phones' launcher icons, which need room around the wheel.
ICON = svg(1024, 1024, placed(MARK, .97), NAVY)
IOS = .82  # wheel 64% of the square; iOS cuts the corners itself
ANDROID = .59  # wheel 50 of 108 dp: 69% of the 72 dp that launchers show
layer = lambda body, bg=None: svg(1024, 1024, body, bg)
FILES = {  # name: (svg, width, height, pixel scale, image mode)
    "play/icon-512.png": (ICON, 1024, 1024, .5, "RGBA"),
    "play/feature-graphic-en.png": (feature("en"), 1024, 500, 1, "RGB"),
    "play/feature-graphic-am.png": (feature("am"), 1024, 500, 1, "RGB"),
    "play/feature-graphic-en-2.png": (feature("en-2"), 1024, 500, 1, "RGB"),
    "play/feature-graphic-am-2.png": (feature("am-2"), 1024, 500, 1, "RGB"),
    "web/icon.png": (ICON, 1024, 1024, 1, "RGB"),  # in-app logo and website home-screen icons
    # Only the dark iOS icon may be transparent (iOS puts its own dark background behind it).
    "ios/icon-light.png": (layer(placed(MARK, IOS), NAVY), 1024, 1024, 1, "RGB"),
    "ios/icon-dark.png": (layer(placed(MARK, IOS)), 1024, 1024, 1, "RGBA"),
    "ios/icon-tinted.png": (layer(placed(MARK, IOS, style="filter:grayscale(1) brightness(1.65)"), ("#242424", "#0C0C0C")), 1024, 1024, 1, "RGB"),
    # Android shows the middle 72 of the 108 dp layer, then cuts it to the phone's shape.
    "android/adaptive-foreground.png": (layer(placed(MARK, ANDROID)), 1024, 1024, 1, "RGBA"),
    "android/adaptive-background.png": (layer("", NAVY), 1024, 1024, 1, "RGB"),
    "android/adaptive-monochrome.png": (layer(placed(MONO, ANDROID)), 1024, 1024, 1, "RGBA"),
    # Used with expo-splash-screen imageWidth 200, so the mark is 172 dp wide (Android's limit is a 192 dp circle).
    "launch/splash-icon.png": (layer(placed(MARK, 1.1)), 1024, 1024, 1, "RGBA"),
}


def draw(names):
    face = "".join(
        f'@font-face{{font-family:Z;font-weight:{w};src:url(data:font/ttf;base64,{base64.b64encode((FONTS/f"{n}/NotoSansEthiopic_{n}.ttf").read_bytes()).decode()})}}'
        for w, n in ((600, "600SemiBold"), (800, "800ExtraBold")))
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        for name in names:
            body, w, h, k, mode = FILES[name]
            page = browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=k)
            page.set_content(f"<style>{face if 'feature' in name else ''}body{{margin:0}}svg{{display:block}}</style>{body}")
            page.evaluate("document.fonts.ready")
            data = page.screenshot(omit_background=True)
            page.close()
            out = HERE / name
            out.parent.mkdir(parents=True, exist_ok=True)
            Image.open(io.BytesIO(data)).convert(mode).save(out, optimize=True)
        browser.close()


def install():
    """Copies and scales the finished pictures into the app and the website."""
    for src, name in (("ios/icon-light", "icon"), ("ios/icon-dark", "icon-dark"), ("ios/icon-tinted", "icon-tinted"),
                      ("android/adaptive-foreground", "adaptive-icon"), ("android/adaptive-background", "adaptive-background"),
                      ("android/adaptive-monochrome", "adaptive-monochrome"), ("launch/splash-icon", "splash-icon")):
        shutil.copyfile(HERE / f"{src}.png", MOBILE / f"{name}.png")
    icon = Image.open(HERE / "web/icon.png")
    size = lambda px, mode="RGB": icon.convert(mode).resize((px, px), Image.LANCZOS)
    size(256).save(MOBILE / "logo-tile.png", optimize=True)
    size(64).save(MOBILE / "favicon.png", optimize=True)
    for px, name in ((180, "apple-touch-icon"), (192, "icon-192"), (512, "icon-512"), (512, "icon-maskable-512")):
        size(px).save(WEB / f"public/{name}.png", optimize=True)
    wheel = Image.open(HERE / "launch/splash-icon.png")
    # Browser tab and website logo: only the wheel, transparent around it. Browsers keep a tab icon by its
    # address for a long time, so give tab-icon.* a new name (app/[locale]/layout.tsx) when the logo changes.
    edge = 512 - 440 - 8  # the wheel is a circle of radius 440 in this picture
    bare = wheel.crop((edge, edge, 1024 - edge, 1024 - edge))
    tab = lambda px: bare.resize((px, px), Image.LANCZOS)
    tab(96).save(WEB / "public/tab-icon.png", optimize=True)
    tab(48).save(WEB / "public/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=[tab(16), tab(32)])
    for w, h, name in ((1170, 2532, "splash-ios"), (1080, 1920, "splash-android")):
        page, m = Image.new("RGB", (w, h), LAUNCH), wheel.resize((w // 2, w // 2), Image.LANCZOS)
        page.paste(m, ((w - m.width) // 2, (h - m.height) // 2), m)
        page.save(WEB / f"public/{name}.png", optimize=True)
    logo = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="104 104 816 816">{MARK}</svg>\n'
    for name in ("logo", "tab-icon"):
        (WEB / f"public/{name}.svg").write_text(logo, encoding="utf8", newline="\n")


if __name__ == "__main__":
    names = list(FILES)
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(draw, (names[::2], names[1::2])))
    install()
