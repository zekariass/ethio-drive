# Google Play listing

The description text, with the disclaimer and source links that Google requires, is in [`listing.md`](listing.md). The rest of this file is about the screenshots.

## Screenshots

`screenshots/` holds the finished set: 8 screens for each slot, all 24-bit PNG without transparency, under 8 MB each.

| Folder | Size | Text on top | Play Console slot |
|---|---|---|---|
| `screenshots/phone-en/` | 1440 × 2560 | English caption | Phone screenshots, English (default) listing |
| `screenshots/phone-am/` | 1440 × 2560 | Amharic caption | Phone screenshots, Amharic translation |
| `screenshots/tablet-7/` | 1440 × 2560 | none | 7-inch tablet screenshots |
| `screenshots/tablet-10/` | 1800 × 3200 | none | 10-inch tablet screenshots |

The screens, in the order Play shows them: `00-home`, `00-licence`, `01-learn`, `02-practice`, `03-mock-test`, `04-signs`, `05-reader`, `07-review`. Phone listings take 2 to 8 screenshots, and at least 4 make the app eligible for Google's larger placements. Each tablet size needs at least 4; their file names carry the size (`01-7-learn`, `01-10-learn`). Google advises against extra text on large screens, so the tablet images have none.

The Amharic captions in `captions.json` were written by Claude. Have a native speaker read them before you upload.

## How they are made

Two steps, from the repo root.

### 1. Draw the app screens

`draw_screens.js` draws each screen in HTML from the app's real content pack (`zey-drive-mobile/assets/content/pack-am.zdpack`), with the app's dark theme (its default), layouts, font, Amharic labels, icons and licence vehicle drawings, and photographs it with Chrome at the device's pixel size:

- phone: 405 × 909 dp at about 2.67× (1080 × 2424, like a Pixel 9);
- 7-inch tablet: 600 × 960 dp at 2× (the app keeps its phone layout);
- 10-inch tablet: 800 × 1280 dp at 2× (the app scales text 1.3×).

The person's name, scores and progress are examples. Every question, sign, section and label comes from the app.

The layouts are copied from the app by hand, so they do not follow it by themselves. After a design change in the app, compare each screen with it, change the script and redraw.

Needs Google Chrome, `npm install` done in `zey-drive-mobile` (for the font and icons), and `puppeteer-core` installed anywhere:

```bash
PUPPETEER_CORE=<path to node_modules/puppeteer-core> node store-assets/play/draw_screens.js store-assets/play/captures
```

This writes `captures/phone/`, `captures/tablet-7/` and `captures/tablet-10/`. Set `ONLY=05-reader,00-home` to redraw only some screens, and `CHROME=<path>` if Chrome is somewhere else.

### 2. Build the store images

Needs Python with Pillow:

```bash
python -X utf8 store-assets/play/make_screenshots.py \
  --phone store-assets/play/captures/phone \
  --tablet7 store-assets/play/captures/tablet-7 \
  --tablet10 store-assets/play/captures/tablet-10 \
  --out store-assets/play/screenshots
```

It puts each capture on the brand background and, on phone, adds the caption from `captions.json` for each language. The file names must match the keys in `captions.json`; add a key for each new screen.

## Upload

Play Console → your app → **Store presence → Main store listing** (and the Amharic translation for `phone-am`). Use the folders as shown in the table above.

## Capturing from a device instead

`make_screenshots.py` takes any plain captures. To use real ones from an emulator with a 1080-wide screen (the `Pixel_9` AVD on this PC):

```bash
ADB="$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe"
# a clean status bar (9:00, full battery and Wi-Fi, no notifications)
"$ADB" shell settings put global sysui_demo_allowed 1
"$ADB" shell am broadcast -a com.android.systemui.demo -e command enter
"$ADB" shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0900
"$ADB" shell am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false
"$ADB" shell am broadcast -a com.android.systemui.demo -e command network -e wifi show -e level 4 -e fully true -e mobile hide
"$ADB" shell am broadcast -a com.android.systemui.demo -e command notifications -e visible false

# open a screen in the app, then:
"$ADB" exec-out screencap -p > store-assets/play/captures/phone/01-learn.png

# tablets (portrait; restart the app after each change, it picks text scaling at start)
"$ADB" shell wm size 1200x1920 && "$ADB" shell wm density 320   # 7-inch
"$ADB" shell wm size 1600x2560 && "$ADB" shell wm density 320   # 10-inch
"$ADB" shell wm size reset && "$ADB" shell wm density reset
```

Then run step 2. `--crop-top 130` cuts the status bar off.
