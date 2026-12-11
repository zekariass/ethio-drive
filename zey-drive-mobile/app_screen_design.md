# AI App Store Screenshot Design Automation

---

## Purpose

Use this prompt to instruct an AI image generation tool (e.g. Midjourney, DALL-E, Figma AI, or any design automation) to produce **App Store / Google Play promotional screenshots** for the **Ethio Drive** mobile app.

Each screenshot must be created as a **separate image file** at the exact pixel dimensions required by Apple and Google for the specified display sizes.

---

## Target Display Sizes

### iPhone 6.5-inch (iPhone 14 Plus / iPhone 13 Pro Max / iPhone 11 Pro Max)

- **Exact dimensions:** 1284 × 2778 pixels
- **Orientation:** Portrait
- **Format:** PNG or JPEG (no alpha)
- **DPI:** 72

### iPad 12.9-inch (iPad Pro 12.9" 6th gen)

- **Exact dimensions:** 2048 × 2732 pixels
- **Orientation:** Portrait
- **Format:** PNG or JPEG (no alpha)
- **DPI:** 72

---

## Number of Screenshots

Provide the AI the exact number of screenshots you want generated. Replace `[N]` below with your count:

> Generate **[N] separate screenshots** for iPhone 6.5-inch AND **[N] separate screenshots** for iPad 12.9-inch.

Each screenshot corresponds to one app screen captured from the simulator.

---

## App Identity

- **App Name:** Ethio Drive
- **Tagline:** Practice driving theory questions, mock tests and traffic signs in 25+ languages.
- **Primary Color (dark background):** `#0f172a` (slate-900)
- **Accent Color:** `#3b82f6` (blue-500)
- **Secondary Accent:** `#10b981` (emerald-500)
- **Text Color (on dark):** `#ffffff`
- **Text Color (secondary):** `#94a3b8` (slate-400)
- **Font Style:** Clean, modern sans-serif (SF Pro / Inter weight family)
- **UI Framework Style:** NativeWind (Tailwind-like utility styling on React Native)
- **Dark Mode:** Yes — the app uses dark theme with slate backgrounds

---

## Global Design Rules for All Screenshots

1. **Device frame:** Show the app screen inside a realistic device frame (iPhone or iPad bezel) centered on a gradient or solid background.
2. **Background:** Use a subtle gradient from `#0f172a` to `#1e293b` or a complementary brand gradient behind the device frame.
3. **Headline text:** Each screenshot must have a short bold headline above or beside the device frame describing the feature shown (max 5-6 words).
4. **Sub-headline (optional):** A single short sentence below the headline providing context.
5. **Text styling:** Headline in white bold (36-48pt for iPhone, 48-64pt for iPad). Sub-headline in slate-400 color, regular weight (20-28pt for iPhone, 28-36pt for iPad).
6. **Device content:** The actual simulator screenshot should fill the device screen exactly — no stretching, no cropping. Maintain original aspect ratio.
7. **Spacing:** Generous padding around the device frame. Nothing should touch the edges of the final image.
8. **No watermarks, no logos outside the app.** The app icon can optionally appear in the first screenshot only.
9. **Consistency:** All screenshots in a set must share the same background style, text placement, and spacing pattern.
10. **Separate files:** Each screenshot must be exported as its own individual file, not a montage.

---

## Screenshot Screens (Map Each to a Simulator Capture)

Below are the app screens available. Select which ones to use and assign one simulator capture per screenshot slot:

| # | Screen Name | Suggested Headline | Description of Content |
|---|---|---|---|
| 1 | Home | Your Study Dashboard | Main home screen showing categories grid, progress summary, and quick-action buttons. Dark slate background with card-based layout. |
| 2 | Question Bank — Categories | 800+ Practice Questions | Grid/list of question categories with lock icons for premium, progress indicators per category. |
| 3 | Question Bank — Practice | Learn at Your Pace | Active question card with multiple choice answers, explanation section, and flag button. |
| 4 | Mock Test — In Progress | Simulate the Real Exam | Timed mock test interface showing question, timer countdown, progress bar, answer options. |
| 5 | Mock Test — Results | Track Your Readiness | Results summary screen showing score percentage, pass/fail status, correct/incorrect breakdown. |
| 6 | Traffic Signs | Master Traffic Signs | Grid of traffic sign cards with images and labels, organized by category tabs. |
| 7 | Flagged Questions | Review What Matters | List of user-flagged questions with category tags and quick-access to retry. |
| 8 | Pricing / Subscription | Unlock Premium Access | Subscription offering cards showing plans, pricing, and feature comparison. |
| 9 | Profile | Your Progress at a Glance | User profile with stats, study streaks, and account info. |
| 10 | Language Switcher | Study in 25+ Languages | Language selection modal/screen showing language list (English, Amharic, Tigrinya, Somali, Arabic, etc.). |
| 11 | Settings | Personalize Your Experience | Settings screen with dark mode toggle, notification preferences, jurisdiction selector. |
| 12 | Help / Contact | We're Here to Help | Help center or contact form screen. |

---

## How to Use This Prompt

### Step 1: Take Simulator Screenshots

Capture each screen from Xcode Simulator (iPhone 14 Plus for 6.5" and iPad Pro 12.9" for iPad).

### Step 2: Provide to AI

Give the AI tool this entire document plus the simulator screenshots as reference images. Specify the exact number:

```
Create [N] App Store screenshots for iPhone 6.5-inch (1284×2778px) based on the attached simulator captures.
Create [N] App Store screenshots for iPad 12.9-inch (2048×2732px) based on the attached simulator captures.

Each screenshot must:
- Be a SEPARATE image file at the exact pixel dimensions specified
- Show the simulator capture inside a device frame
- Have a headline and optional sub-headline text
- Use the dark gradient background (#0f172a → #1e293b)
- Use white bold text for headlines
- Follow the styling rules in the attached design document
- Be numbered sequentially (e.g., iphone_01.png, iphone_02.png, ipad_01.png, ipad_02.png)
```

### Step 3: Assign Screenshots to Screens

Map each of your `[N]` simulator captures to the screen table above. For example:

```
Screenshot 1 → Home (headline: "Your Study Dashboard")
Screenshot 2 → Question Bank Categories (headline: "800+ Practice Questions")
Screenshot 3 → Mock Test In Progress (headline: "Simulate the Real Exam")
...
```

### Step 4: Output Requirements

- **iPhone files:** `iphone_6.5_01.png` through `iphone_6.5_[N].png` — each 1284×2778px
- **iPad files:** `ipad_12.9_01.png` through `ipad_12.9_[N].png` — each 2048×2732px
- **Total output:** `[N] × 2` files (one set per device size)

---

## Quality Checklist

- [ ] Each image is exactly the correct pixel dimensions
- [ ] Device frame matches the target device (iPhone or iPad)
- [ ] Simulator capture is not stretched or cropped
- [ ] Headline text is readable and properly positioned
- [ ] Background gradient is consistent across all screenshots
- [ ] No text overlaps the device frame
- [ ] Files are named sequentially and clearly
- [ ] Dark theme is maintained throughout
- [ ] Brand colors are used consistently
- [ ] Each file is a separate standalone image

---

## Notes

- The app supports dark mode by default — all simulator captures should be taken in dark mode for visual consistency.
- The app name "Ethio Drive" and the tagline can appear on the first screenshot but should not be repeated on every screen.
- Keep headlines short and action-oriented — they should communicate value, not describe UI elements.
- For iPad screenshots, the device frame should be slightly smaller relative to the canvas to leave more room for text and padding.
