/**
 * Public pages of the laws behind the lessons (Ministry of Justice, justice.gov.et).
 * Same list in the app (zey-drive-mobile/src/constants/lawSources.ts) and in the Google Play
 * description (store-assets/play/listing.md); change all three together.
 */
export const LAW_SOURCES = [
  { key: 'traffic', url: 'https://justice.gov.et/en/law/road-transport-traffic-control-council-of-ministers-regulation/' },
  { key: 'transport', url: 'https://justice.gov.et/en/law/road-transport-proclamation/' },
  { key: 'licence', url: 'https://justice.gov.et/en/law/drivers-qualification-certification-license-proclamation-2/' },
] as const
