import { create } from "zustand";
import type { LeaseClaims, LeaseStatus } from "./lease";

export type ImportPhase = "idle" | "opening" | "importing" | "ready" | "error";

export interface UpdateState {
  checking: boolean;
  downloading: boolean;
  /** 0..1 while downloading */
  progress: number | null;
  availableVersion: number | null;
  availableSize: number | null;
  error: string | null;
}

export interface OfflineState {
  /** content.db holds a pack and the app can read it. */
  contentReady: boolean;
  importPhase: ImportPhase;
  /** 0..1 during the first-launch import. */
  importProgress: number;
  importError: string | null;
  packVersion: number | null;
  packLang: string | null;

  lease: {
    status: LeaseStatus;
    claims: LeaseClaims | null;
    /** epoch ms */
    leaseUntil: number | null;
    deviceRevoked: boolean;
  };

  lastSyncedAt: number | null;
  syncing: boolean;
  syncError: string | null;
  outboxCount: number;

  update: UpdateState;

  set: (patch: Partial<Omit<OfflineState, "set" | "setUpdate" | "setLease">>) => void;
  setUpdate: (patch: Partial<UpdateState>) => void;
  setLease: (patch: Partial<OfflineState["lease"]>) => void;
}

export const useOfflineStore = create<OfflineState>()((set) => ({
  contentReady: false,
  importPhase: "idle",
  importProgress: 0,
  importError: null,
  packVersion: null,
  packLang: null,
  lease: { status: "none", claims: null, leaseUntil: null, deviceRevoked: false },
  lastSyncedAt: null,
  syncing: false,
  syncError: null,
  outboxCount: 0,
  update: {
    checking: false,
    downloading: false,
    progress: null,
    availableVersion: null,
    availableSize: null,
    error: null,
  },
  set: (patch) => set(patch),
  setUpdate: (patch) => set((s) => ({ update: { ...s.update, ...patch } })),
  setLease: (patch) => set((s) => ({ lease: { ...s.lease, ...patch } })),
}));
