# Ethio Drive Mobile App

---

## Project Overview

This project is the React Native mobile application for Ethio Drive.

Existing systems:

* Backend: Spring Boot
* Web App: Next.js
* Mobile App: Expo + React Native + TypeScript

The mobile app must align with the same backend domain logic, business rules, API contracts, and subscription model already used by the web application.

This is a production-grade educational platform focused on:

* Question Bank
* Mock Tests
* Traffic Signs
* Flagged Questions
* Subscription Management
* Multilingual Learning
* User Profiles
* Help Center
* Settings

The app must be scalable, maintainable, and suitable for long-term development.

---

## Core Tech Stack

### Core

* Expo (Managed Workflow)
* React Native
* TypeScript

### Navigation

* React Navigation

### State Management

* Zustand (client state only)
* React Query (server state only)

### Networking

* Axios
* Axios interceptors
* expo-secure-store
* AsyncStorage

### Payments / Subscriptions

* Stripe for web payments through the existing Next.js + Spring Boot backend flow
* RevenueCat for mobile Apple App Store and Google Play in-app purchase orchestration
* Web Stripe payments and mobile RevenueCat payments must remain separate
* For mobile apps, RevenueCat is the source of truth for mobile subscription status and mobile paid-feature access
* Backend Stripe/web entitlement logic must not be used to block RevenueCat-gated mobile features such as Mock Test and locked Question Categories

### Notifications & Analytics

* Expo Notifications
* Firebase Analytics

### Crash Reporting

* Sentry (Expo SDK)

### Internationalisation

* i18next
* react-i18next
* Expo Localization

### UI

* NativeWind

### Build & Deployment

* EAS Build
* EAS Submit
* Expo Updates (optional)

### Testing

* Jest
* React Native Testing Library
* Detox

### Optional

* react-hook-form
* Zod

---

## Required Folder Structure

```text
src/
  api/
  assets/
  components/
    common/
    ui/
    language-switcher/
  config/
  constants/
  hooks/
  i18n/
  navigation/
  screens/
    auth/
    home/
    question-bank/
    mock-test/
    profile/
    settings/
    help/
    pricing/
    traffic-signs/
  services/
  store/
    auth/
    app/
    language/
  types/
  utils/
  providers/
```

This structure must be preserved.

Do not create random folders outside this structure unless clearly justified.

---

## Non-Negotiable Architecture Rules

## Rule 1: React Query = Server State ONLY

Use React Query only for:

* API data fetching
* mutations
* caching
* invalidation
* pagination
* backend synchronization

Never use React Query for:

* UI state
* theme state
* modal state
* selected tab state
* local preferences

---

## Rule 2: Zustand = Client State ONLY

Use Zustand only for:

* auth session state
* selected jurisdiction
* selected language
* app preferences
* theme state
* onboarding state
* local UI state

Never use Zustand for:

* API fetched lists
* backend resources
* server cache

---

## Rule 3: Axios = API Layer ONLY

All backend communication must go through:

```text
src/api/
```

Never call APIs directly inside screens or components.

Never use fetch directly.

Only Axios.

---

## Rule 4: No Business Logic Inside Screens

Screens must be thin.

Screens should only:

* render UI
* call hooks
* trigger actions

Business logic must live inside:

* services/
* hooks/
* store/

Never inside screens.

---

## Rule 5: Reusable Components First

Avoid duplicated UI.

If a UI pattern is used more than once:
→ create a reusable component.

Examples:

* Language switcher
* Buttons
* Cards
* Error states
* Loading states
* Empty states
* Upgrade modal
* Question cards

---

## API Contract Rules

## Source of Truth = API Docs

Always use API documentation as the source of truth.

Do not assume endpoints.
Do not invent request fields.
Do not invent response fields.

Use the API docs inside:

```text
mobile-app/api_docs/
```

Examples:

* jurisdiction.md
* authentication.md
* auth.md
* mock-test.md
* question-bank.md
* pricing.md
* subscriptions.md

If API docs exist:
→ follow them strictly.

---

## Local Storage Rules

Use storage only for:

* selected jurisdiction
* selected language
* cached language preferences
* lightweight app preferences
* lightweight non-sensitive session metadata

Never store large datasets in local storage.

Never store backend server-state lists such as jurisdiction languages if they may change in the backend.

Use:

* expo-secure-store for sensitive values such as access tokens and refresh tokens
* AsyncStorage for normal preferences and non-sensitive lightweight metadata

Never access storage directly inside components.

Always use reusable storage services.

---

## Authentication and Session Rules

The app must clearly distinguish between:

* unauthenticated user
* guest authenticated user
* real authenticated user
* upgraded user converted from guest to registered user

Guest users are backend identities and must not be treated as disposable during normal usage.

A guest user may own:

* progress
* flagged questions
* practice history
* mock test history
* language preferences
* other non-payment app records

However, mobile subscription purchases should be associated with a real backend user ID from the database unless a specific guest purchase/linking strategy is explicitly implemented later.

Rules:

* Do not silently recreate a guest user if an existing guest session expires.
* Do not overwrite an existing guest session with a new guest user.
* Do not downgrade a real authenticated user into a guest user.
* Do not infer guest/user only from token existence.
* Persist lightweight session metadata so the app can restore whether the current session belongs to a guest or real user.
* Access tokens and refresh tokens must be stored only in SecureStore.
* Guest access should not be lost just because a guest refresh token expires.
* Registered/real users continue to use the normal backend auth refresh behavior.

Guest user creation is allowed during first-time startup or jurisdiction setup when no existing session identity exists.

---

## Guest Session Persistence Rules

Guest sessions must be backed by a backend `guest_sessions` table so guest access is recoverable.

Use exactly this table structure for guest sessions:

```text
guest_sessions
- id
- guest_user_id
- refresh_token_hash
- expires_at
- revoked_at
- created_at
- updated_at
```

Do not add extra fields unless explicitly requested.

Rules:

* Store only a hash of the guest refresh token in the database, never the raw refresh token.
* Associate guest sessions with `guest_user_id`.
* The mobile app should store the raw guest refresh token securely in SecureStore.
* The backend should validate guest refresh requests using the `guest_sessions` table.
* Revoked guest sessions must not be refreshable.
* Registered users and upgraded users from guest must continue using the existing real-user backend refresh behavior.

---

## Guest Session Table

Use exactly this table structure for guest sessions:

```text
guest_sessions
- id
- guest_user_id
- refresh_token_hash
- expires_at
- revoked_at
- created_at
- updated_at
```

Do not add extra fields unless explicitly requested.

---

## Guest Token Refresh Rules

Guest users should not lose access when both the guest access token and guest refresh token expire.

For guest users:

```text
Guest access token expires
→ mobile app calls refresh endpoint with guest refresh token
→ backend validates guest session using guest_sessions
→ backend returns new access token and new refresh token
→ mobile app saves new tokens securely
→ guest access continues
```

If the guest refresh token itself is expired, the refresh endpoint should recover the same guest identity using the `guest_sessions` table:

```text
Guest refresh token expired
→ mobile app calls refresh endpoint
→ backend uses guest_sessions
→ backend generates a new access token and refresh token for the same guest_user_id
→ backend stores the new refresh_token_hash in guest_sessions
→ mobile app saves new tokens securely
→ guest access continues without creating a new guest user
```

Important:

* Do not create a new guest user just because the guest refresh token expired.
* Refresh must preserve the same `guest_user_id`.
* Guest refresh recovery must happen through the refresh endpoint and `guest_sessions` table.
* The device should receive new tokens without losing the guest identity.
* If a guest session cannot be recovered, the app should route to safe session recovery instead of silently creating a new guest user.
* Registered users and upgraded users from guest must continue using the existing real-user backend refresh behavior.

For registered/real users:

* Keep the existing backend auth behavior.
* If real user refresh fails, do not create a guest user.
* Route to login/session expired flow.
* Do not change real-user auth behavior unless explicitly requested.

For upgraded users from guest to registered user:

* Once upgraded, use registered-user auth behavior.
* Do not continue treating the user as a guest session.
* Do not use guest refresh recovery after upgrade unless backend explicitly supports linked migration.

---

## Internationalisation Rules

Supported Languages:

* English (en)
* Amharic (am)
* Tigrinya (ti)
* Somali (so)
* Arabic (ar)

Rules:

* No hardcoded UI strings
* All static strings must use i18n keys
* Language switcher must be reusable
* Selected language must persist locally

Initially:
show strings in original language (English)

Dynamic content from backend:

* questions
* explanations
* tips
* traffic signs
  must support runtime language switching.

---

## Navigation Rules

Main app uses:

* Bottom Tab Navigation

Required bottom tabs:

* Home
* Profile
* Share
* Help

Feature screens must be grouped by domain.

Avoid giant navigation files.

Navigation must stay modular.

---

## UI Rules

Use NativeWind consistently.

Rules:

* clean mobile-first design
* professional spacing
* no cluttered layouts
* reusable UI components
* proper loading states
* proper empty states
* proper retry states

Splash screen must follow provided design assets.

Do not redesign assets without instruction.

---

## Error Handling Standards

Every major flow must support:

* loading state
* empty state
* error state
* offline state
* retry action

Must create reusable:

* Network error screen
* Generic error component

No silent failures.

No hidden loading.

---

## Subscription and Mobile Access Architecture

Ethio Drive has two separate subscription/payment systems:

1. Web payments through Stripe
2. Mobile payments through RevenueCat

These systems must remain separate.

The current web setup stays as it is.

Mobile apps must use RevenueCat for mobile subscriptions, mobile offerings, and mobile paid-feature access checks.

For mobile apps:

* RevenueCat is used to display mobile subscription offerings.
* RevenueCat is used to purchase mobile subscriptions.
* RevenueCat is used to check whether the mobile user has an active subscription/entitlement.
* Mock Test and locked Question Categories should be accessible when RevenueCat reports an active mobile subscription/entitlement.
* Backend should not check backend active entitlement to allow access to RevenueCat-gated mobile Mock Test or locked Question Categories.

---

## Web Payment Architecture

The existing web payment setup must stay as it is.

Web architecture:

```text
Next.js Web App → Stripe → Spring Boot backend → existing web payment/subscription logic
```

Rules:

* Do not modify the existing web Stripe payment flow for mobile requirements.
* Do not migrate web payments into RevenueCat.
* Do not make mobile RevenueCat logic break the existing Stripe web flow.
* Web users continue to use Stripe through the existing backend integration.

---

## Mobile Payment Architecture

Mobile apps must use RevenueCat for mobile subscriptions.

Mobile architecture:

```text
React Native Mobile App → RevenueCat → Apple App Store / Google Play Billing
```

RevenueCat is the mobile source of truth for mobile subscription status inside the mobile app.

For mobile apps:

* Display subscription offerings from RevenueCat.
* Do not display mobile subscription offerings from backend `subscription_package` records.
* Use RevenueCat offerings/packages for mobile pricing UI.
* Use RevenueCat CustomerInfo / active entitlement / active subscription status to decide whether mobile users can access paid mobile features.
* Question categories and Mock Test access in the mobile app should be allowed when the current mobile user has an active RevenueCat entitlement or active RevenueCat subscription.
* The backend should not block mobile Question Categories or Mock Test access by checking backend active entitlement.
* Backend APIs for mobile learning content should trust authenticated mobile requests and not enforce backend subscription entitlement checks for RevenueCat-gated mobile access unless explicitly required for security or abuse control.
* RevenueCat offerings are for displaying products/packages; RevenueCat entitlements or active subscription status are for access checks.

Important distinction:

```text
Web access/subscriptions → Stripe/backend web subscription logic
Mobile access/subscriptions → RevenueCat mobile subscription status
```

---

## RevenueCat Identity Rules

RevenueCat purchases must be associated with the real backend user ID from the database.

Rules:

* Configure or log in to RevenueCat using the backend real user ID when the user is registered/logged in.
* RevenueCat purchase flow should require a real backend user ID.
* Do not purchase RevenueCat subscriptions using a guest user ID unless a separate guest-purchase strategy is explicitly implemented later.
* Do not use a hardcoded RevenueCat user ID such as `guest`, `anonymous`, `0`, or any shared value.
* Do not use random client-only IDs for registered users.
* RevenueCat App User ID for a real user must match the backend real user ID.
* Guest users should be asked to register or log in before purchasing mobile subscriptions.
* If guest purchases are later allowed, define a safe guest-to-user linking strategy before implementation.

---

## Mobile RevenueCat Access Rules

For mobile app paid feature access:

Use RevenueCat to check whether the current mobile user has an active subscription/entitlement.

Paid mobile features include:

* Mock Test
* Locked Question Categories
* Any future mobile-only paid feature

Rules:

* Do not check backend `subscription_package` records to display mobile offerings.
* Do not use backend Stripe subscription state to unlock mobile-only RevenueCat-gated features unless explicitly required later.
* Do not rely on backend entitlements for mobile Mock Test and Question Category access.
* Use RevenueCat customer info / active entitlement / active subscription status in the mobile app to gate these features.
* Keep the RevenueCat entitlement identifier centralized in config/constants.
* Never scatter RevenueCat entitlement IDs across screens.
* If the user has no active RevenueCat subscription, show the upgrade modal or pricing screen.
* If the user has an active RevenueCat subscription, allow access.

---

## Mobile Pricing Rules

Mobile Pricing screen must show RevenueCat offerings.

Rules:

* Fetch offerings from RevenueCat SDK.
* Render RevenueCat packages/products.
* Do not fetch or render backend `subscription_package` records for mobile Pricing unless explicitly requested for non-payment metadata.
* Purchase flow must use RevenueCat purchase APIs.
* Restore purchase flow must use RevenueCat restore APIs.
* After purchase/restore, refresh RevenueCat customer info and update client subscription state.
* Use backend user ID as RevenueCat App User ID for real users.
* Do not implement Stripe checkout inside the mobile app for digital subscriptions.

---

## Mobile Subscription Lifecycle Rules

RevenueCat handles mobile store mechanics and mobile subscription status.

Required mobile lifecycle flow:

```text
User logs in / has backend real user ID
→ Mobile app logs in to RevenueCat with backend real user ID
→ Mobile app displays RevenueCat offerings
→ User purchases via RevenueCat
→ RevenueCat handles Apple/Google purchase
→ Mobile app refreshes RevenueCat customer info
→ Mobile app unlocks RevenueCat-gated mobile features
```

Cancellation flow:

```text
User cancels through Apple/Google subscription management or RevenueCat management URL
→ RevenueCat updates subscription/customer info
→ Mobile app refreshes RevenueCat customer info
→ Mobile app removes access after RevenueCat reports inactive/expired entitlement
```

Upgrade/downgrade flow:

```text
User chooses another RevenueCat package in mobile app
→ App starts RevenueCat purchase flow
→ Apple/Google handles plan change
→ RevenueCat updates customer info
→ Mobile app uses updated RevenueCat state for access
```

Rules:

* Do not build a custom mobile payment flow outside Apple/Google IAP for digital subscriptions unless a store-rule exception clearly applies.
* Do not display backend Stripe packages as mobile IAP offerings.
* Do not display backend `subscription_package` records as mobile subscription offerings.
* Do not reset RevenueCat identity during token refresh.
* Do not clear RevenueCat subscription state during normal JWT refresh.
* Mobile app must gracefully refresh RevenueCat customer info after app start, login, purchase, restore, and foreground resume.
* Mobile RevenueCat subscription checks are separate from backend Stripe/web entitlement checks.

---

## Pricing and Locked Feature Rules

Locked categories and paid mobile features must respect RevenueCat mobile subscription status.

The app must show an upgrade modal or pricing screen when RevenueCat reports no active subscription.

Rules:

* Mobile locked category access is controlled by RevenueCat active subscription state in the mobile app.
* Mobile Mock Test access is controlled by RevenueCat active subscription state in the mobile app.
* Mobile Pricing screen displays RevenueCat offerings.
* Backend `subscription_package` records are not used for mobile pricing display.
* Backend should not reject mobile Mock Test or Question Category access solely because backend Stripe entitlement is missing.
* Client-side RevenueCat state is the mobile access gate for these features.

---

## Feature Development Strategy

CRITICAL RULE:

Only build ONE feature at a time.

Never implement multiple major systems together.

Correct order:

1. Foundation
2. Splash + Jurisdiction
3. Guest Session Creation
4. Global Theme + Error UI Foundation
5. Home
6. Authentication / Session Recovery
7. Question Bank
8. Mock Test
9. Traffic Signs
10. Flagged Questions
11. Pricing
12. Profile
13. Settings
14. Help

This order must be respected unless explicitly changed.

---

## Code Quality Standards

Required:

* strict TypeScript
* reusable components
* small focused files
* no giant screens
* no giant hooks
* no duplicated logic
* clean naming
* proper typing
* scalable architecture

Avoid:

* hardcoded values
* inline business rules
* mixed UI + API logic
* random helper files
* over-engineering

Code should feel like senior-level production code.

---

## Final Engineering Rule

Always prioritize:

Scalability > Speed

Maintainability > Quick hacks

Architecture > Shortcuts

Long-term quality > Fast temporary solutions

This project must remain clean as it grows.

No technical debt by default.