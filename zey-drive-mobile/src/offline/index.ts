/**
 * Offline core (M-2). SQLite is the source of truth for content (content.db)
 * and learner activity (user.db); premium is gated by the signed lease;
 * activity reaches the server through the outbox. See `_handoff/M-2.md`.
 */
export { bootstrapOffline } from "./bootstrap";
export { useOfflineStore } from "./store";
export type { OfflineState, ImportPhase } from "./store";
export { useLocalQuery } from "./useLocalQuery";
export { notify, subscribe } from "./events";
export type { DataTopic } from "./events";
export { resolveMedia, normalizeMediaKey } from "./media";
export {
  useEntitlement,
  isTopicLocked,
  isSectionLocked,
  isSignLocked,
  isBookLocked,
  isSearchHitLocked,
  canStartMock,
} from "./entitlement";
export type { Entitlement } from "./entitlement";
export { runSync, hasServerSession } from "./sync";
export type { SyncReason, SyncResult } from "./sync";
export { fetchLease, loadLease, getDeviceId, DeviceRevokedError } from "./lease";
export type { LeaseClaims, LeaseStatus } from "./lease";
export {
  checkForUpdate,
  installUpdate,
  syncContentLanguage,
  getWifiOnly,
  setWifiOnly,
  UpdateBlockedError,
} from "./contentUpdater";
export type { ContentSyncResult } from "./contentUpdater";
export { enqueue } from "./outbox";
export type { OutboxType, OutboxPayloads } from "./outbox";
export { META, getMeta, setMeta, getMetaNumber } from "./meta";
export * as contentRepo from "./repos/contentRepo";
export * as userRepo from "./repos/userRepo";
export type {
  BookRow,
  SectionRow,
  SectionDetail,
  TopicRow,
  QuestionRow,
  OptionRow,
  SignRow,
  SignCategoryRow,
  SearchHit,
  LicenceCategoryRow,
  MockConfigRow,
} from "./repos/contentRepo";
export type { PracticeSession, PracticeMode, MockSession, ReadingProgressRow } from "./repos/userRepo";
export { drawMockTest, gradeMock } from "./mockDraw";
export {
  startPractice,
  answerPractice,
  optionOrderFor,
  startMock,
  submitMock,
  mockBreakdown,
  computeReadiness,
  MockUnavailableError,
  PRACTICE_SESSION_SIZE,
} from "./services";
export { ALL_LICENCES_CODE, useActiveLicenceCategory } from "./useLicence";
export type { ActiveLicence } from "./useLicence";
