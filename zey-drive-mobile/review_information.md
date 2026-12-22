# App Review: Additional Information (Zey Drive)

> **INTERNAL: delete this box before pasting the rest into App Store Connect / Google Play Console.**
> Things you must do or decide first:
> 1. **Demo account.** A reviewer outside Ethiopia cannot receive an Ethiopian SMS code, so phone sign-in cannot be used for review. Create a Google account for review, sign in with it once in the app, then give it paid access in the back office (a manual access grant). Fill in the two `[FILL IN]` lines in section 2.
> 2. **iPhone payment rule (the main risk).** Paid access is sold through ArifPay and bank/Telebirr transfer, not through Apple In-App Purchase. Apple may reject this under its payment rules (guideline 3.1.1), and may also ask for Sign in with Apple next to Google sign-in (guideline 4.8). Check the current rules for your case before submitting to Apple. Google Play is the lower-risk first release. This file does not claim an exemption; do not add one unless you have confirmed it.
> 3. **Sign in with Apple** is switched off on the server (`AUTH_APPLE_ENABLED=false`) until `APPLE_CLIENT_ID` and the Apple Services ID exist.
> 4. Check the version and the numbers (questions, signs) below against the build you submit.

---

**App name:** Zey Drive
**Bundle ID / package name:** com.zeydrive.app
**Version:** 1.0.0

---

## 1. App overview

Zey Drive helps people in Ethiopia prepare for the driving **theory** test. It contains:

- A reading course in 10 chapters (traffic rules, signs, vehicle care, safe driving, and more).
- About 3,600 practice questions, with explanations.
- Timed mock tests that follow the real test format.
- A traffic-sign library with pictures (in the Learn tab).
- Flagged questions and a "my mistakes" list for revision.

The course text and questions are in **Amharic**. The app menus are available in English, Amharic, Afaan Oromoo and Tigrinya. Most content works **offline** after the first download.

The app does not use the camera, location, contacts or microphone.

---

## 2. Signing in

There are two ways in:

- **Phone number + SMS code** (the main way for users in Ethiopia).
- **Sign in with Google.**

Email sign-up and guest mode are not offered in this version.

### Demo account for review

Phone sign-in needs an Ethiopian mobile number, so please use Google sign-in:

- **Google account:** `[FILL IN: review Google account email]`
- **Password:** `[FILL IN: password]`

This account has paid access already, so every chapter, all practice questions and all mock tests are unlocked.

To see what a new, unpaid user sees, sign in with any other Google account. It starts on the free tier.

### Deleting an account

A user can delete their account in the app (Profile tab, then Delete Account). It is also described at https://www.zeydrive.com/en/account-deletion

---

## 3. What is free and what is paid

**Free:** the warning-sign part of chapter 1 (sections 1.1 and 1.1.1), the warning signs in the traffic-sign library, their practice questions, and one mock test. Every other section shows its first paragraph, and the other sign categories show a lock.

**Paid:** the other nine chapters, the remaining practice questions and the other mock tests. When a user opens something locked, the app shows a screen with the available packages. Prices are shown in Ethiopian birr (ETB) before the user pays.

### How a user pays

The app offers two options, both processed outside the App Store:

1. **Pay online.** The user is taken to the secure ArifPay page (Telebirr and other local channels) and returns to the app.
2. **Pay and verify.** The user sends the exact amount by bank or Telebirr transfer to a listed account, then enters the receipt reference in the app. The reference is checked automatically against the bank's record, and access is activated when it matches.

The app does not use Apple In-App Purchase or Google Play Billing. Access is tied to the user's account, so signing in again on another device restores it. There is nothing to "restore" from the store; "Restore purchases" in Settings refreshes the user's access from the server.

---

## 4. How to test

1. Open the app and sign in with the demo Google account above. Everything is unlocked.
2. Open the **Practice** tab, pick any topic, and answer a few questions.
3. Open the **Mock test** tab and start a test. It runs against a timer and ends with a result.
4. Open the **Learn** tab and read any chapter.
5. In the **Learn** tab, open the traffic signs card and browse the signs.
6. Sign out, then sign in with a different Google account to see the free tier and the package screen. (Completing a payment needs an Ethiopian bank or Telebirr account, so it cannot be tested from outside Ethiopia.)

---

## 5. Other features

- **Light and dark mode** (Settings).
- **Language:** the app menus can be changed at any time (Settings).
- **Support:** a contact form and "My messages" inside the app; support@zeydrive.com.

---

## 6. Links

- **Terms of Use:** https://www.zeydrive.com/en/terms
- **Privacy Policy:** https://www.zeydrive.com/en/privacy
- **Account deletion:** https://www.zeydrive.com/en/account-deletion
- **Support:** support@zeydrive.com

---

## 7. Summary for reviewers

| Item | Detail |
|---|---|
| Sign-in options | Phone + SMS code, Google |
| Demo account | Google account in section 2 (paid access already granted) |
| Guest mode | Not offered |
| Free content | Warning signs (book, sign library, practice questions), 1 mock test |
| Paid content | Other chapters, other practice questions, other mock tests |
| Payment | ArifPay (online) and bank/Telebirr transfer with receipt check; no store billing |
| Account deletion | In the app (Profile) and on the website |
| Content language | Amharic (menus in English, Amharic, Oromo, Tigrinya) |
