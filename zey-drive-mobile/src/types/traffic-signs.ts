// ── Asset ────────────────────────────────────────────────────────────────

export interface TrafficSignAsset {
  url: string;
  type: string; // "image", "video", etc.
  contentType: string; // MIME e.g. "image/png", "video/mp4"
  size: number;
  filename: string;
  alt?: string | null;
  order?: number | null;
  caption?: string | null;
  uploadedAt: string;
}

// ── Translations ─────────────────────────────────────────────────────────

export interface TrafficSignTranslations {
  [languageCode: string]: {
    name?: string;
    description?: string;
    caption?: string;
  };
}

// ── Category ─────────────────────────────────────────────────────────────

export interface TrafficSignCategory {
  id: number;
  jurisdictionId: number;
  name: string;
  description: string;
  asset?: TrafficSignAsset;
  translations: TrafficSignTranslations;
  isActive: boolean;
}

// ── Sign ─────────────────────────────────────────────────────────────────

export interface TrafficSign {
  id: number;
  categoryId: number;
  description: string; // may contain HTML
  translations: TrafficSignTranslations;
  signAsset: TrafficSignAsset; // the primary sign image
  additionalAssets: TrafficSignAsset[];
  realLifeAssets: TrafficSignAsset[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ── Paginated response ───────────────────────────────────────────────────

export interface TrafficSignsPage {
  content: TrafficSign[];
  page: {
    number: number;
    size: number;
    totalElements: number;
    totalPages: number;
  };
}

// ── Navigation params ────────────────────────────────────────────────────

export interface TrafficSignDetailParams {
  categoryId: number;
}

// ── View mode ────────────────────────────────────────────────────────────

export type TrafficSignViewMode = "card" | "immersive";
export type TrafficSignGalleryTab = "additional" | "reallife";
