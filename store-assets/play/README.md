# Google Play screenshots

`make_screenshots.py` turns plain app screenshots into finished Play Console images:

- **Phone:** 1440 × 2560 (9:16), brand background, a short caption on top, one set per language in `captions.json` (`out/phone-am/`, `out/phone-en/`).
- **Tablets:** 9:16 (16:9 for landscape captures), brand background, **no text** (Google advises against extra text on large screens): 7-inch at 1440 × 2560 (`out/tablet-7/`), 10-inch at 1800 × 3200 (`out/tablet-10/`).

All output is 24-bit PNG without transparency, under 8 MB, within Play's size limits.

`samples-not-for-upload/` holds samples made from **drawn** screens: 3 phone screens in two languages, and 4 screens each for 7-inch and 10-inch tablets. Use them only to judge the design. Google requires screenshots of the real app, so don't upload them.

## Make the real ones

### 1. Capture the screens

Use an emulator with a 1080-wide screen (the `Pixel_9` AVD on this PC). A phone below 1080 px wide is too small: Play wants at least 1080 × 1920 for its larger placements.

```bash
ADB="$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe"
# light mode, and a clean status bar (9:00, full battery and Wi-Fi, no notifications)
"$ADB" shell cmd uimode night no
"$ADB" shell settings put global sysui_demo_allowed 1
"$ADB" shell am broadcast -a com.android.systemui.demo -e command enter
"$ADB" shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0900
"$ADB" shell am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false
"$ADB" shell am broadcast -a com.android.systemui.demo -e command network -e wifi show -e level 4 -e fully true -e mobile hide
"$ADB" shell am broadcast -a com.android.systemui.demo -e command notifications -e visible false

# open a screen in the app, then:
"$ADB" exec-out screencap -p > store-assets/play/captures/phone/01-learn.png
```

Name the files to match the keys in `captions.json` (`01-learn`, `02-practice`, `03-mock-test`, …). Add a key for each new screen. Play shows them in file-name order. Phone listings take 2 to 8 screenshots, and at least 4 make the app eligible for Google's larger placements.

**Tablets:** switch the same emulator to a tablet screen, capture, then switch back. The app is portrait-only, so capture in portrait.

```bash
# 7-inch (600 dp wide: the app keeps its phone layout)
"$ADB" shell wm size 1200x1920 && "$ADB" shell wm density 320
# restart the app, open each screen, capture into store-assets/play/captures/tablet-7/

# 10-inch (800 dp wide: the app scales its text 1.3x)
"$ADB" shell wm size 1600x2560 && "$ADB" shell wm density 320
# restart the app, open each screen, capture into store-assets/play/captures/tablet-10/

"$ADB" shell wm size reset && "$ADB" shell wm density reset
```

Each tablet size needs at least 4 screenshots. Restart the app after changing the size, because it decides on tablet text scaling when it starts.

### 2. Build the store images

From the repo root (needs Python with Pillow, and `npm install` done in `zey-drive-mobile` for the font):

```bash
python store-assets/play/make_screenshots.py \
  --phone store-assets/play/captures/phone \
  --tablet7 store-assets/play/captures/tablet-7 \
  --tablet10 store-assets/play/captures/tablet-10 \
  --out store-assets/play/out
```

`--crop-top 130` cuts the status bar off if you'd rather not show it.

### 3. Upload

Play Console → your app → **Store presence → Main store listing**:

- **Phone screenshots:** `out/phone-en/` on the English (default) listing, `out/phone-am/` on the Amharic translation.
- **7-inch tablet screenshots:** `out/tablet-7/`. **10-inch tablet screenshots:** `out/tablet-10/`.

The Amharic captions in `captions.json` were written by Claude. Have them read by a native speaker before you upload.
