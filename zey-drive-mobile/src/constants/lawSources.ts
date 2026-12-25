/**
 * Public pages of the laws behind the lessons (Ministry of Justice, justice.gov.et).
 * Google Play asks for these: an app with government information must link its original sources.
 * Same list on the website (zey-drive-fe/lib/config/law-sources.ts) and in the store
 * description (store-assets/play/listing.md); change all three together.
 */
export const LAW_SOURCES = [
  { key: "traffic", url: "https://justice.gov.et/en/law/road-transport-traffic-control-council-of-ministers-regulation/" },
  { key: "transport", url: "https://justice.gov.et/en/law/road-transport-proclamation/" },
  { key: "licence", url: "https://justice.gov.et/en/law/drivers-qualification-certification-license-proclamation-2/" },
] as const;
