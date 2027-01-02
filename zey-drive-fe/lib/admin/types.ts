/**
 * Back office types. Shapes follow the backend DTOs:
 * - content: `AdminContentDtos` / `ContentDrafts` (BE-2), text fields are language maps {am, om, ti, en};
 * - translations: `AdminTranslationController` (BE-1);
 * - billing, devices, activity: BE-3.
 */

export type LangCode = 'am' | 'om' | 'ti' | 'en';
export type LangMap = Partial<Record<string, string>>;

export const CONTENT_LANGS: { code: LangCode; native: string }[] = [
  { code: 'am', native: 'አማርኛ' },
  { code: 'om', native: 'Afaan Oromoo' },
  { code: 'ti', native: 'ትግርኛ' },
  { code: 'en', native: 'English' },
];

// ------------------------------------------------------------------ content

export interface TopicAdmin {
  id: number;
  code: string;
  parentId?: number | null;
  parentCode?: string | null;
  name: LangMap;
  description?: LangMap;
  sort?: number;
  isFree?: boolean;
  effectiveFree?: boolean;
  icon?: string | null;
  active?: boolean;
  licenceCategoryIds?: number[];
  sectionIds?: number[];
  sectionNumbers?: string[];
  questionCount?: number;
  children?: TopicAdmin[];
}

export interface TopicDraft {
  code?: string;
  parentId?: number | null;
  name?: LangMap;
  description?: LangMap;
  sort?: number;
  isFree?: boolean;
  icon?: string | null;
  active?: boolean;
  licenceCategoryIds?: number[];
  sectionIds?: number[];
}

export interface SectionAdmin {
  id: number;
  bookId?: number;
  bookCode?: string;
  parentId?: number | null;
  number: string;
  title: LangMap;
  bodyMd?: LangMap;
  sort?: number;
  isFree?: boolean | null;
  effectiveFree?: boolean;
  active?: boolean;
  targetQuestions?: number | null;
  licenceCategoryIds?: number[];
  questionCount?: number;
  signIds?: number[];
  updatedAt?: string;
  children?: SectionAdmin[];
}

export interface BookAdmin {
  id: number;
  code: string;
  number: string;
  title: LangMap;
  description?: LangMap;
  sort?: number;
  isFree?: boolean;
  active?: boolean;
  licenceCategoryIds?: number[];
  sectionCount?: number;
  sections?: SectionAdmin[];
}

export interface BookDraft {
  code?: string;
  number?: string;
  title?: LangMap;
  description?: LangMap;
  sort?: number;
  isFree?: boolean;
  active?: boolean;
  licenceCategoryIds?: number[];
}

export interface SectionDraft {
  number?: string;
  bookId?: number;
  title?: LangMap;
  bodyMd?: LangMap;
  sort?: number;
  isFree?: boolean | null;
  inheritFree?: boolean;
  active?: boolean;
  targetQuestions?: number | null;
  licenceCategoryIds?: number[];
}

export type QuestionType = 'SINGLE_CHOICE' | 'TRUE_FALSE';
export type QuestionStatus = 'draft' | 'in_review' | 'published';

export interface OptionAdmin {
  id?: number;
  position?: number;
  text: LangMap;
  correct?: boolean;
  media?: string | null;
  mediaUrl?: string | null;
}

export interface QuestionAdmin {
  id: number;
  code: string;
  type: QuestionType;
  topicId?: number;
  topicCode?: string;
  sectionIds?: number[];
  sectionNumbers?: string[];
  difficulty?: number;
  shuffleOptions?: boolean;
  media?: string | null;
  mediaUrl?: string | null;
  status: QuestionStatus;
  sourceRef?: string | null;
  active?: boolean;
  text: LangMap;
  options: OptionAdmin[];
  /** Id for the translation API (`explanations`); absent when the question has no explanation. */
  explanationId?: number;
  explanation?: LangMap;
  createdAt?: string;
  updatedAt?: string;
}

export interface QuestionListItem {
  id: number;
  code: string;
  type: QuestionType;
  status: QuestionStatus;
  active?: boolean;
  topicId?: number;
  topicCode?: string;
  sectionNumbers?: string[];
  difficulty?: number;
  text?: string;
  optionCount?: number;
  hasExplanation?: boolean;
  media?: string | null;
  updatedAt?: string;
}

export interface OptionDraft {
  id?: number;
  text: LangMap;
  correct: boolean;
  media?: string | null;
}

export interface QuestionDraft {
  code?: string;
  type: QuestionType;
  topicId?: number;
  sectionIds: number[];
  difficulty: number;
  shuffleOptions: boolean;
  media?: string | null;
  status?: QuestionStatus;
  sourceRef?: string | null;
  active?: boolean;
  text: LangMap;
  options: OptionDraft[];
  explanation?: LangMap;
}

export interface SignCategoryAdmin {
  id: number;
  code: string;
  name: LangMap;
  description?: LangMap;
  sort?: number;
  media?: string | null;
  mediaUrl?: string | null;
  active?: boolean;
  signCount?: number;
}

export interface SignAdmin {
  id: number;
  code: string;
  categoryId: number;
  categoryCode?: string;
  name?: LangMap;
  description?: LangMap;
  media?: string | null;
  mediaUrl?: string | null;
  sectionId?: number | null;
  sectionNumber?: string | null;
  sort?: number;
  active?: boolean;
  /** Learners without a package see it (its book section is free, or it has none). */
  free?: boolean;
  /** A co-owner's new sign, hidden from learners: waiting for an admin, or returned by one. */
  approval?: 'waiting' | 'returned' | null;
}

export interface SignCategoryDraft {
  code?: string;
  name?: LangMap;
  description?: LangMap;
  sort?: number;
  media?: string | null;
  active?: boolean;
}

export interface SignDraft {
  code?: string;
  categoryId?: number;
  name?: LangMap;
  description?: LangMap;
  media?: string | null;
  sectionId?: number | null;
  sort?: number;
  active?: boolean;
}

export interface MediaAdmin {
  id: number;
  key: string;
  mime?: string;
  width?: number | null;
  height?: number | null;
  sha256?: string;
  size?: number;
  storage?: string;
  url?: string;
  updatedAt?: string;
  /** False: no question, sign or text uses it, so learners never see it. */
  used?: boolean;
}

export interface ContentSettings {
  maxOptions: number;
  freeMockTests: number;
}

export interface MarkdownCheck {
  valid: boolean;
  errors: string[];
  teaser: string;
  mediaKeys: string[];
  tableRows: number;
  proseLength: number;
}

export type CoverageStatus = 'green' | 'amber' | 'red';

export interface CoverageSection {
  id: number;
  number: string;
  title: string;
  bookId: number;
  bookCode: string;
  depth: number;
  published: number;
  unpublished: number;
  target: number;
  targetOverride?: number | null;
  status: CoverageStatus;
  proseLength: number;
  tableRows: number;
  signs: number;
  topicIds: number[];
}

export interface CoverageReport {
  totals: { sections: number; green: number; amber: number; red: number; published: number; target: number };
  sections: CoverageSection[];
  topics: { topicId: number; code: string; name: string; parentId?: number | null; published: number; target: number; status: CoverageStatus }[];
}

export interface ReleaseAdmin {
  id: number;
  version: number;
  lang: string;
  publishedAt: string;
  publishedBy?: string;
  sha256?: string;
  size?: number;
  storageKey?: string;
  mediaCount?: number;
  notes?: string | null;
  minAppVersion?: string | null;
}

export interface ImportIssue {
  file: string;
  code: string;
  reason: string;
}

/** An item in the zip whose current version was made in the back office (its newest change). */
export interface BackofficeEdit {
  type: string;
  code: string;
  file: string;
  action: string;
  changedAt: string;
  changedBy: string | null;
  changedByRole: string | null;
}

/** What a real import does with back-office edits: keep them (skip those items) or replace them with the files. */
export type BackofficeEditsChoice = 'keep' | 'replace';

export interface ImportReport {
  dryRun: boolean;
  ok: boolean;
  errors: ImportIssue[];
  warnings: ImportIssue[];
  counts: Record<string, number>;
  created: Record<string, number>;
  backofficeEdits?: BackofficeEdit[];
  kept?: Record<string, number>;
  replaced?: Record<string, number>;
}

// ------------------------------------------------------------------ review queue and change log

/** Entity types in the content change log. */
export type ChangeEntityType = 'question' | 'section' | 'sign' | 'topic' | 'book' | 'sign_category' | 'media' | 'import' | 'release';

/** One row of the content change log (`/admin/content/review/changes`, `/review/history`). */
export interface ContentChange {
  id: number;
  entityType: ChangeEntityType | string;
  entityId?: number | null;
  entityLabel?: string | null;
  /** create, update, deactivate, submit, approve, return, unpublish, publish, status, upload, replace, import, release */
  action: string;
  summary?: string | null;
  changedBy?: string | null;
  changedByRole?: string | null;
  changedAt: string;
  needsReview?: boolean | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
}

/** What waits for an admin (ADMIN only). */
export interface ReviewSummary {
  questionsInReview: number;
  /** New signs from co-owners; hidden until approved. */
  signsWaiting: number;
  changesToCheck: number;
  total: number;
}

// ------------------------------------------------------------------ translations

export type TranslationEntity =
  | 'questions'
  | 'options'
  | 'explanations'
  | 'tips'
  | 'categories'
  | 'licence-categories'
  | 'traffic-sign-categories'
  | 'traffic-signs'
  | 'books'
  | 'book-sections'
  | 'subscription-packages';

export type TranslationStatus = 'draft' | 'machine' | 'reviewed' | 'published';

export interface TranslationView {
  lang: string;
  languageId: number;
  nativeName: string;
  isSource: boolean;
  isContentEnabled: boolean;
  exists: boolean;
  status: TranslationStatus | null;
  isStale: boolean;
  fields: Record<string, string | null>;
  updatedAt?: string | null;
}

export interface TranslationCoverage {
  languages: { code: string; nativeName: string; isSource: boolean; isUiEnabled: boolean; isContentEnabled: boolean }[];
  entities: {
    entity: TranslationEntity;
    total: number;
    byLanguage: Record<string, { translated: number; published: number; stale: number; missing: number; percentPublished: number }>;
  }[];
}

// ------------------------------------------------------------------ reference data

export interface LicenceCategory {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  sort?: number;
  isDefault?: boolean;
  questionCount?: number;
}

export interface LanguageAdmin {
  id: number;
  code: string;
  name: string;
  nativeName: string;
  isSource: boolean;
  isUiEnabled: boolean;
  isContentEnabled: boolean;
  sortOrder: number;
  deletedAt?: string | null;
}

export interface SystemConfigItem {
  id: number;
  name: string;
  value: string;
  jurisdictionId?: number | null;
  updatedAt?: string;
}

// ------------------------------------------------------------------ mock tests

export interface MockTestConfigAdmin {
  id: number;
  jurisdictionId: number;
  jurisdictionCode?: string;
  licenceCategoryId: number;
  licenceCategoryCode?: string;
  licenceCategoryName?: string;
  totalQuestions: number;
  durationMinutes: number;
  passMark: number;
  passPercentage?: number;
  topicWeights: Record<string, number> | null;
  avoidRecentSessions: number | null;
  active: boolean;
  updatedAt?: string;
}

export interface MockTestAdmin {
  id: number;
  userId: string;
  userEmail?: string;
  userPhone?: string | null;
  userName?: string;
  licenceCategory?: { id: number; code: string; name: string } | null;
  status: string;
  totalQuestions: number;
  questionsAnswered?: number;
  correctAnswers?: number;
  totalScore?: number;
  passingScore?: number;
  passed?: boolean | null;
  totalTimeSeconds?: number | null;
  startedAt?: string;
  completedAt?: string | null;
}

// ------------------------------------------------------------------ billing

export interface PackageAdmin {
  id: number;
  jurisdictionId: number;
  code: string;
  name: string;
  description?: string | null;
  amountMinor: number;
  currency: string;
  period: string;
  periodDisplay?: string;
  isActive: boolean;
  saleType?: 'NONE' | 'PERCENTAGE' | 'FIXED' | null;
  saleValue?: number | null;
  saleExpireAt?: string | null;
  durationMonths: number | null;
  /** Set instead of durationMonths for an N_DAY package. */
  durationDays?: number | null;
  sortOrder: number;
  badge?: string | null;
  availableFrom?: string | null;
  availableUntil?: string | null;
  maxDevices?: number | null;
  offlineLeaseDays?: number | null;
  isLifetime: boolean;
  salePriceMinor?: number;
  saleEndsAt?: string;
  payableMinor: number;
  licenceCategoryScope?: string[];
  configuredSalePriceMinor?: number;
  translations?: Record<string, Record<string, string>>;
  featuresMd?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PackageWrite {
  jurisdictionId?: number;
  code?: string;
  amountMinor?: number;
  currency?: string;
  period?: string;
  durationMonths?: number | null;
  durationDays?: number | null;
  isActive?: boolean;
  sortOrder?: number;
  badge?: string | null;
  availableFrom?: string | null;
  availableUntil?: string | null;
  maxDevices?: number | null;
  offlineLeaseDays?: number | null;
  salePriceMinor?: number | null;
  saleExpireAt?: string | null;
  saleType?: 'NONE';
  licenceCategoryScope?: string[];
  clearSale?: boolean;
  clearAvailability?: boolean;
  translations?: Record<string, Record<string, string>>;
}

export interface PaymentAdmin {
  id: number;
  paymentReference: string;
  status: string;
  paymentChannel?: string;
  paymentMethodCode?: string;
  paymentMethodDisplayName?: string;
  amountMinor: number;
  /** What was received when an admin approved a different amount; null = amountMinor. */
  receivedAmountMinor?: number | null;
  /** The referral code used, the price before its discount, and the discount (null when none). */
  referralCode?: string | null;
  listAmountMinor?: number | null;
  referralDiscountMinor?: number | null;
  /** What the learner typed: the receipt number and the other fields (account digits, phone). */
  submittedReference?: string | null;
  submittedFields?: Record<string, unknown> | null;
  /** Set when the learner asked for this check themselves. */
  reviewRequestedAt?: string | null;
  reviewRequestNote?: string | null;
  /** Read from the receipt by the verifier (only while a decision is needed; null when it found no receipt). */
  receiptPayerName?: string | null;
  receiptReceiverName?: string | null;
  receiptAmountMinor?: number | null;
  receiptPaidAt?: string | null;
  /** Why the payment was flagged (review_required), e.g. amount_mismatch. */
  verificationFailureCode?: string | null;
  verificationFailureDetails?: Record<string, unknown> | null;
  currency: string;
  userId: string;
  userEmail?: string;
  userPhone?: string | null;
  subscriptionPackageId?: number;
  subscriptionPackageCode?: string;
  subscriptionPeriodSnapshot?: string;
  durationMonthsSnapshot?: number | null;
  durationDaysSnapshot?: number | null;
  verificationMode?: string | null;
  providerTransactionId?: string | null;
  gatewayReference?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  paymentExpiresAt?: string | null;
  paidAt?: string | null;
  refundedAt?: string | null;
  refundedBy?: string | null;
  refundReason?: string | null;
  refundReference?: string | null;
  createdAt: string;
  updatedAt?: string;
}

/** What a refund changed (POST /admin/billing/payments/{id}/refund). */
export interface RefundResult {
  payment: PaymentAdmin;
  /** shortened | ended | unchanged | already_ended | none */
  accessAction: string;
  accessUntil?: string | null;
  restoredEntitlementId?: number | null;
  restoredUntil?: string | null;
  /** none | cancelled | already_paid | already_cancelled */
  commissionAction: string;
  commissionMinor?: number | null;
  partnerCode?: string | null;
  notes: string[];
}

export type RevenueGroup = 'day' | 'week' | 'month' | 'year';

export interface BillingSummary {
  from: string;
  to: string;
  timeZone: string;
  currency: string;
  totals: { payments: number; revenueMinor: number; payers: number };
  byPackage: { packageId: number; code: string; payments: number; revenueMinor: number }[];
  byMethod: { method: string; channel: string; payments: number; revenueMinor: number }[];
  byDay: { date: string; payments: number; revenueMinor: number }[];
  /** Grouping of byPeriod; date is the period label: YYYY-MM-DD (day, or the Monday of a week), YYYY-MM, YYYY. */
  groupBy?: RevenueGroup;
  byPeriod?: { date: string; payments: number; revenueMinor: number }[];
  paymentsCreatedByStatus: Record<string, number>;
  /** Users with premium now = paid (a succeeded payment is linked to it) + given free by an admin. */
  activeEntitledUsers: number;
  activePaidUsers: number;
  activeFreeUsers: number;
  devicesSeen: { last7Days: number; last30Days: number; users7Days: number; users30Days: number };
}

// ------------------------------------------------------------------ users

export interface UserListItem {
  id: string;
  /** Null for phone accounts and guests. */
  email: string | null;
  phoneNumber?: string | null;
  isGuest?: boolean;
  fullName?: string | null;
  role: string;
  hasActiveSubscription?: boolean;
  emailVerified?: boolean;
  isActive?: boolean;
  createdAt?: string;
  lastLoginAt?: string | null;
}

export interface UserDetail {
  id: string;
  /** Null for phone accounts and guests. */
  email: string | null;
  isGuest?: boolean;
  authProvider?: string | null;
  fullName?: string | null;
  role: string;
  active?: boolean;
  emailVerified?: boolean;
  phoneNumber?: string | null;
  preferredLanguage?: string | null;
  createdAt?: string;
  lastLoginAt?: string | null;
  deactivatedAt?: string | null;
}

export interface DeviceAdmin {
  id: number;
  deviceId: string;
  platform?: string | null;
  model?: string | null;
  appVersion?: string | null;
  firstSeen?: string;
  lastSeen?: string;
  revokedAt?: string | null;
  revokedReason?: 'DEVICE_LIMIT' | 'ADMIN' | null;
  active: boolean;
}

export interface UserActivity {
  lastSeen?: string | null;
  lastEventAt?: string | null;
  eventsByType?: Record<string, { accepted: number; rejected: number }>;
  practiceAttempts?: number;
  mockTests?: { completed: number; passed: number; lastCompletedAt?: string | null };
  readingSections?: { touched: number; completed: number };
  premium?: boolean;
  entitlement?: unknown;
}

export interface EntitlementAdmin {
  id: number;
  userId: string;
  entitlementType?: string;
  type?: string;
  provider?: string;
  providerRef?: string | null;
  status: string;
  startsAt?: string;
  expiresAt?: string | null;
  createdAt?: string;
}

// ------------------------------------------------------------------ support inbox

export type SupportStatus = 'NEW' | 'READ' | 'REPLIED' | 'CLOSED';

export interface SupportMessage {
  id: number;
  senderType: 'USER' | 'GUEST' | 'ADMIN';
  message: string;
  createdAt: string;
}

export interface SupportThread {
  id: number;
  reference: string;
  subject: string;
  status: SupportStatus;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  userPhone: string | null;
  guestName: string | null;
  guestEmail: string | null;
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
}

// ------------------------------------------------------------------ paging

export interface Paged<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

// ---------------------------------------------------------------- payment settings

export type PaymentChannel = 'ONLINE_PAYMENT' | 'MANUAL_TRANSFER';

export interface PaymentChannelAdmin {
  channel: PaymentChannel;
  /** Database switch (editable). */
  enabled: boolean;
  /** Backend config switch (env BILLING_ONLINE_ENABLED / BILLING_MANUAL_ENABLED). */
  configEnabled: boolean;
  activeMethods: number;
  /** False when the active online gateway has no API key on the server. */
  gatewayReady: boolean;
  /** False when no active direct-transfer method has a real account to pay into. */
  accountReady: boolean;
  /** Offered to learners right now. */
  effective: boolean;
}

export interface ReceivingAccountAdmin {
  id: number;
  paymentMethodId: number;
  label: string | null;
  bankName: string | null;
  accountHolderName: string | null;
  accountNumber: string | null;
  phoneNumber: string | null;
  note: string | null;
  showBankName: boolean;
  showAccountHolderName: boolean;
  showAccountNumber: boolean;
  showPhoneNumber: boolean;
  showNote: boolean;
  isActive: boolean;
  displayOrder: number;
  updatedAt?: string | null;
}

export type ReceivingAccountWrite = Partial<Omit<ReceivingAccountAdmin, 'id' | 'paymentMethodId' | 'updatedAt'>>;

export interface PaymentMethodAdmin {
  id: number;
  code: string;
  displayName: string;
  paymentChannel: PaymentChannel;
  providerCode: string | null;
  displayOrder: number;
  isActive: boolean;
  paymentInstructions: string | null;
  verificationRail: string | null;
  verificationParams: Array<Record<string, unknown>> | null;
  receivingAccounts: ReceivingAccountAdmin[];
  /** False for a direct-transfer method without a real account: learners don't see it. */
  hasAccount: boolean;
  hasPlaceholders: boolean;
}

export interface PaymentMethodWrite {
  displayName?: string;
  displayOrder?: number;
  isActive?: boolean;
  paymentInstructions?: string;
  verificationRail?: string;
}

export interface PaymentSettingsAdmin {
  jurisdictionId: number;
  verifier: { provider: string; configured: boolean };
  channels: PaymentChannelAdmin[];
  methods: PaymentMethodAdmin[];
  verificationRails: string[];
}

// ---------------------------------------------------------------- referrals

export type PartnerType = 'instructor' | 'school' | 'influencer' | 'other';
export type PartnerStatus = 'pending' | 'approved' | 'suspended' | 'rejected';
export type CommissionStatus = 'owed' | 'paid' | 'cancelled';

export interface ReferralStats {
  /** Learners whose first purchase earned a commission (cancelled ones excluded). */
  students: number;
  owedMinor: number;
  paidMinor: number;
  owedCount: number;
  paidCount: number;
}

export interface ReferralPartnerAdmin {
  id: number;
  code: string;
  displayName: string;
  partnerType: PartnerType;
  status: PartnerStatus;
  commissionPercent: number;
  discountPercent: number;
  phone?: string | null;
  email?: string | null;
  socialLink?: string | null;
  payoutDetails?: string | null;
  applicationNote?: string | null;
  adminNote?: string | null;
  userId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  createdAt: string;
  approvedAt?: string | null;
  /** Payments that used the code; the code is fixed once this is above 0. */
  referredPayments: number;
  stats: ReferralStats;
}

export interface ReferralPartnerWrite {
  displayName: string;
  partnerType?: PartnerType;
  code?: string;
  commissionPercent?: number;
  discountPercent?: number;
  phone?: string;
  email?: string;
  socialLink?: string;
  payoutDetails?: string;
  adminNote?: string;
  /** The partner's account by email: undefined keeps it, '' unlinks it. */
  userEmail?: string;
  /** On create only: pending or approved. */
  status?: 'pending' | 'approved';
}

export interface ReferralCommissionAdmin {
  id: number;
  partnerId: number;
  partnerName?: string | null;
  partnerCode?: string | null;
  paymentId: number;
  paymentReference?: string | null;
  learnerUserId: string;
  learnerEmail?: string | null;
  learnerName?: string | null;
  baseAmountMinor: number;
  commissionPercent: number;
  commissionMinor: number;
  status: CommissionStatus;
  payoutReference?: string | null;
  paidAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  createdAt: string;
}

// ------------------------------------------------------------------ issues

export type IssueStatus = 'NEW' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type IssueSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type IssueSource = 'BACKOFFICE' | 'WEB' | 'APP';
export type IssueCategory =
  | 'TECHNICAL_ERROR' | 'INCORRECT_ANSWER' | 'UNCLEAR_QUESTION' | 'TRANSLATION_ERROR' | 'CONTENT_ERROR'
  | 'PAYMENT' | 'ACCOUNT' | 'SUGGESTION' | 'OTHER';

/** Someone on an issue. Phone and email come to admins and co-owners only. */
export interface IssuePerson {
  id: string;
  name: string;
  role: string | null;
  phone: string | null;
  email: string | null;
}

export interface IssueRow {
  id: number;
  title: string;
  category: IssueCategory;
  severity: IssueSeverity;
  status: IssueStatus;
  source: IssueSource;
  reporter: IssuePerson | null;
  assignee: IssuePerson | null;
  createdAt: string;
  updatedAt: string;
}

export interface IssuePicture {
  id: number
  width: number
  height: number
  sizeBytes: number
  uploadedBy: string
  createdAt: string
  canDelete: boolean
}

export interface IssueDetail {
  issue: IssueRow;
  description: string;
  contact: string | null;
  questionId: number | null;
  questionText: string | null;
  page: string | null;
  appVersion: string | null;
  platform: string | null;
  language: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  notes: { id: number; change: boolean; body: string; author: string; createdAt: string }[];
  images: IssuePicture[]
  /** Pictures this person may not see. */
  hiddenImages: number
  canAssign: boolean;
  canEdit: boolean;
  canChangeStatus: boolean;
}

type IssueCounts = Partial<Record<IssueStatus, number>>;

export interface IssueStats {
  total: number;
  byStatus: IssueCounts;
  bySeverity: Partial<Record<IssueSeverity, IssueCounts>>;
  byCategory: Partial<Record<IssueCategory, IssueCounts>>;
  bySource: Partial<Record<IssueSource, IssueCounts>>;
  staff: { id: string; name: string; role: string | null; logged: number; loggedOpen: number; assignedOpen: number; resolved: number }[];
}

export interface IssueFilter {
  /** Comma-separated statuses. */
  status?: string;
  severity?: string;
  category?: string;
  source?: string;
  reporterId?: string;
  assigneeId?: string;
  q?: string;
  from?: string;
  page?: number;
  size?: number;
}

export interface IssueDraft {
  title: string;
  description: string;
  category: IssueCategory;
  severity: IssueSeverity;
  questionId?: number | null;
  assigneeId?: string | null;
}

/** Only the fields present change; `assigneeId: ''` takes the assignee off. */
export interface IssueChange {
  title?: string;
  description?: string;
  category?: IssueCategory;
  severity?: IssueSeverity;
  status?: IssueStatus;
  assigneeId?: string;
}
