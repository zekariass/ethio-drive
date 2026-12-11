import type {
  TrafficSignCategory,
  TrafficSign,
  TrafficSignAsset,
} from "@/types/traffic-signs";

export const getCategoryName = (
  category: TrafficSignCategory,
  selectedLanguage: string,
): string => {
  if (!selectedLanguage || selectedLanguage === "en" || !category.translations)
    return category.name;
  return category.translations[selectedLanguage]?.name || category.name;
};

export const getCategoryDescription = (
  category: TrafficSignCategory,
  selectedLanguage: string,
): string => {
  if (!selectedLanguage || selectedLanguage === "en" || !category.translations)
    return category.description;
  return (
    category.translations[selectedLanguage]?.description ||
    category.description
  );
};

export const getSignDescription = (
  sign: TrafficSign,
  selectedLanguage: string,
): string => {
  if (!selectedLanguage || selectedLanguage === "" || !sign.translations)
    return sign.description;
  const translation = sign.translations[selectedLanguage];
  if (translation && typeof translation.description === "string")
    return translation.description;
  return sign.description;
};

export const sortTrafficSignAssets = (
  assets: TrafficSignAsset[],
): TrafficSignAsset[] =>
  [...assets].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
