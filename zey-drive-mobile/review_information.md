# Apple App Review — Additional Information

**App Name:** Ethio Drive
**Bundle ID:** com.ethiodrive.app
**Version:** 1.0.8

---

## 1. App Overview

Ethio Drive is a driving theory exam preparation app. It offers practice questions (800+), timed mock tests, a traffic sign library, flagged questions, and multilingual study tools. The app supports English, Amharic, Tigrinya, Somali, Arabic, and additional languages.

---

## 2. Account & Authentication

The app provides multiple authentication options:

- **Email sign-up / sign-in**
- **Sign in with Apple**
- **Sign in with Google**
- **Continue as Guest**

### Guest User

- Users can start using the app immediately without creating an account by selecting "Continue as Guest."
- A guest user is a real user created on the backend. Guest users can access all app features and can also subscribe to premium plans.
- The only limitation of a guest account is that the user cannot access the same account on other devices (no cross-device sync).
- Guest users can upgrade to a registered account at any time to enable cross-device syncing.

### Demo Account (Provided for Review)

The demo credentials provided in App Store Connect belong to a registered user with an active subscription purchased on another platform (web/Stripe). This subscription is provided for review convenience so the reviewer can see the full unlocked experience.

> **Important:** To test the subscription purchase and paywall flow, the reviewer must first **sign out** of the demo account and then either **continue as guest** or **create a new account**. The demo account's existing subscription will bypass the paywall.

---

## 3. Subscription Information

### Subscription Product Groups

The app offers two subscription product groups via In-App Purchase:

1. **With Translation Access** — Unlocks all premium features plus question and content translation into the user's selected language.
2. **Without Translation (Basic Access)** — Unlocks all premium features without translation capability.

### Features Locked Behind Subscription

The following features require an active subscription to access:

- **Practice Questions** (locked question categories)
- **Mock Tests**

When a user without an active subscription attempts to access a locked feature, the app presents the paywall screen showing available subscription plans.

### Subscription Management

- **RevenueCat** is used as the mobile subscription orchestration layer. All purchases and entitlement checks go through RevenueCat, which communicates with the App Store.
- The app does **not** use any external payment mechanism for digital content. All in-app purchases go through Apple's In-App Purchase system.

### Restore Purchases

The "Restore Purchases" option is available in three locations:

1. **Profile screen**
2. **Settings screen**
3. **Paywall screen**

This allows users to restore previously purchased active subscriptions on a new device or after reinstalling the app.

### Manage Subscription

The app provides a "Manage Subscription" link in both the **Profile** and **Settings** screens. Tapping this link opens Apple's native subscription management screen, where the user can manage their subscription.

---

## 4. How to Test the Subscription Flow

1. **Sign out** of the provided demo account (or launch the app fresh).
2. Choose **"Continue as Guest"** or **create a new account** (email, Apple, or Google).
3. Navigate to a locked feature (e.g., Mock Test, a locked question category) or open profile screen or paywall screen by tapping pricing from home screen.
4. The app will display the **paywall** with the two subscription offerings.
5. Select a plan to initiate the purchase flow via the App Store sandbox.
6. After purchase, the locked features will unlock immediately.
7. To test restore, navigate to **Profile**, **Settings**, or the **Paywall** and tap **"Restore Purchases."**
8. To test subscription management, navigate to **Profile** or **Settings** and tap **"Manage Subscription"** to open Apple's subscription management screen.

---

## 5. Features Requiring a User Account

The following features require the user to have an account (guest or registered):

- **Practice Questions**
- **Mock Tests**
- **Traffic Signs**
- **Flagged Questions**
- **Profile**

A guest user is treated as a fully functional user on the backend and can access all of the above features. The difference between guest and registered is solely cross-device syncing capability.

---

## 6. Additional App Features

- **Theme Setting:** The app supports light and dark mode. The theme can be changed from the **Settings** screen.
- **Multilingual Support:** Users can switch the app language at any time. Current supported languages include English, Amharic, Tigrinya, Somali, and Arabic.
- **Offline-Friendly:** The app caches content for a smooth offline study experience where possible.

---

## 7. Links

- **Terms of Use:** https://www.ethiodrive.com/terms
- **Privacy Policy:** https://www.ethiodrive.com/privacy

---

## 8. Summary for Reviewers

| Item | Detail |
|---|---|
| Guest access available | Yes — full functionality, no sign-up required |
| Guest can subscribe | Yes — through Apple In-App Purchase |
| Guest upgrade to registered | Yes — enables cross-device sync |
| Subscription required for | Practice Questions, Mock Tests |
| Subscription product groups | 2 (With Translation, Without Translation) |
| Restore Purchases locations | Profile, Settings, Paywall |
| Manage Subscription locations | Profile, Settings |
| Sign-in options | Email, Apple, Google, Guest |
| Demo account has existing subscription | Yes — sign out first to test paywall flow |
| External payment for digital content | No — Apple IAP only on mobile |
