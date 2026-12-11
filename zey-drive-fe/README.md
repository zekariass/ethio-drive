# Zey Drive (ዜይ ድራይቭ): web app

Driving-licence theory practice for Ethiopia. This is the learner web app plus the staff backoffice.

- **Stack:** Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/Radix UI, next-intl 4, zustand, axios.
- **Languages:** Amharic `am` (source and default), Afaan Oromoo `om`, Tigrinya `ti` and English `en`. Messages live in `messages/*.json`. Any key missing in om, ti or en falls back to Amharic (`i18n/request.ts`).
- **Payments:** ArifPay (Telebirr USSD push or hosted checkout), in ETB. Amounts are in santim (`amountMinor`). See `app/[locale]/pricing` and `app/[locale]/payment/return`.
- **Design system:** the tokens are in `app/globals.css` (light and dark) and the components in `components/ui`. See `app/[locale]/backoffice/UI_STANDARDS.md`.

## Getting started

```bash
npm install
cp .env.local.example .env.local   # fill in the values
npm run dev                        # http://localhost:3000/am
```

## Environment

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Backend base URL (Spring Boot API) |
| `NEXT_PUBLIC_APP_URL` | Public URL of this app (redirect fix behind proxies) |
| `NEXT_PUBLIC_FILES_BASE_URL` | Base URL for uploaded media |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google sign-in |
| `NEXT_PUBLIC_DEFAULT_JURISDICTION_ID` | Jurisdiction for public pricing (default `1`) |
| `NEXT_PUBLIC_ANDROID_APP_URL` / `NEXT_PUBLIC_IOS_APP_URL` | Store links (iOS is a placeholder until launch) |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Support address shown in the app |

## Scripts

- `npm run dev`: development server
- `npm run build` / `npm start`: production build and server
- `npm run lint`: ESLint
- `npx tsc --noEmit`: type check
