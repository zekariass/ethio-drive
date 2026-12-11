/** Store links for the mobile app. The iOS link is a placeholder until the App Store listing exists. */
export const APP_LINKS = {
  android: process.env.NEXT_PUBLIC_ANDROID_APP_URL || 'https://play.google.com/store/apps/details?id=com.ethiodrive.app',
  ios: process.env.NEXT_PUBLIC_IOS_APP_URL || '#app-store-coming-soon',
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@zeydrive.com',
} as const;
