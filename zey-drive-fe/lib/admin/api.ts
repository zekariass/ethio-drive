import api from '@/lib/api/client';
import type {
  BackofficeEditsChoice, BillingSummary, BookAdmin, BookDraft, ContentChange, ContentSettings, CoverageReport, DeviceAdmin, EntitlementAdmin, ImportReport,
  LanguageAdmin, LicenceCategory, MarkdownCheck, MediaAdmin, MockTestAdmin, MockTestConfigAdmin, PackageAdmin,
  PackageWrite, Paged, PaymentAdmin, PaymentChannel, RefundResult, ReferralCommissionAdmin, ReferralPartnerAdmin, ReferralPartnerWrite, PartnerStatus, CommissionStatus, PaymentMethodAdmin, PaymentMethodWrite, PaymentSettingsAdmin,
  QuestionAdmin, ReceivingAccountAdmin, RevenueGroup, ReceivingAccountWrite, QuestionDraft, QuestionListItem, QuestionStatus, ReleaseAdmin,
  ReviewSummary, SectionAdmin, SectionDraft, SupportStatus, SupportThread, SignAdmin, SignCategoryAdmin, SignCategoryDraft, SignDraft, SystemConfigItem,
  TopicAdmin, TopicDraft, TranslationCoverage, TranslationEntity, TranslationView, UserActivity, UserDetail,
  UserListItem, IssueChange, IssueDetail, IssueDraft, IssueFilter, IssuePerson, IssueRow, IssueStats,
} from './types';

/** Unwraps `{success, data}`; some legacy admin endpoints (languages) answer the raw body. */
function unwrap<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

/** Normalises PageResponse `{content, page:{…}}` and Spring Page `{content, number, …}`. */
function paged<T>(raw: unknown): Paged<T> {
  const r = (raw ?? {}) as {
    content?: T[];
    page?: { number: number; size: number; totalElements: number; totalPages: number };
    number?: number; size?: number; totalElements?: number; totalPages?: number;
  };
  const p = r.page ?? { number: r.number ?? 0, size: r.size ?? 0, totalElements: r.totalElements ?? 0, totalPages: r.totalPages ?? 0 };
  return { items: r.content ?? [], page: p.number, size: p.size, totalElements: p.totalElements, totalPages: p.totalPages };
}

const get = async <T>(url: string, params?: Record<string, unknown>) => unwrap<T>((await api.get(url, { params })).data);
const post = async <T>(url: string, body?: unknown) => unwrap<T>((await api.post(url, body ?? {})).data);
const put = async <T>(url: string, body?: unknown) => unwrap<T>((await api.put(url, body ?? {})).data);
const patch = async <T>(url: string, body?: unknown) => unwrap<T>((await api.patch(url, body ?? {})).data);
const del = async (url: string) => {
  await api.delete(url);
};

const C = '/api/v1/admin/content';

/** Drops undefined/empty-string params so the backend sees "not set". */
function clean(params: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

export const adminApi = {
  // ---------------------------------------------------------------- content
  topics: () => get<TopicAdmin[]>(`${C}/topics`),
  createTopic: (d: TopicDraft) => post<TopicAdmin>(`${C}/topics`, d),
  updateTopic: (id: number, d: TopicDraft) => put<TopicAdmin>(`${C}/topics/${id}`, d),
  deactivateTopic: (id: number) => del(`${C}/topics/${id}`),

  books: () => get<BookAdmin[]>(`${C}/books`),
  book: (id: number) => get<BookAdmin>(`${C}/books/${id}`),
  createBook: (d: BookDraft) => post<BookAdmin>(`${C}/books`, d),
  updateBook: (id: number, d: BookDraft) => put<BookAdmin>(`${C}/books/${id}`, d),
  deactivateBook: (id: number) => del(`${C}/books/${id}`),

  section: (id: number) => get<SectionAdmin>(`${C}/sections/${id}`),
  createSection: (d: SectionDraft) => post<SectionAdmin>(`${C}/sections`, d),
  updateSection: (id: number, d: SectionDraft) => put<SectionAdmin>(`${C}/sections/${id}`, d),
  deactivateSection: (id: number) => del(`${C}/sections/${id}`),
  validateMarkdown: (md: string) => post<MarkdownCheck>(`${C}/markdown/validate`, { md }),

  questions: async (f: { topicId?: number; sectionId?: number; status?: string; type?: string; active?: boolean; q?: string; page?: number; size?: number }) =>
    paged<QuestionListItem>(await get(`${C}/questions`, clean(f))),
  question: (id: number) => get<QuestionAdmin>(`${C}/questions/${id}`),
  createQuestion: (d: QuestionDraft) => post<QuestionAdmin>(`${C}/questions`, d),
  updateQuestion: (id: number, d: QuestionDraft) => put<QuestionAdmin>(`${C}/questions/${id}`, d),
  /** `note` is kept in the change log (an admin's reason when sending a question back). */
  setQuestionStatus: (id: number, status: QuestionStatus, note?: string) =>
    put<QuestionAdmin>(`${C}/questions/${id}/status`, { status, ...(note?.trim() ? { note: note.trim() } : {}) }),
  deactivateQuestion: (id: number) => del(`${C}/questions/${id}`),

  // review queue and change log (summary/changes/checked: ADMIN; history: both roles)
  reviewSummary: () => get<ReviewSummary>(`${C}/review/summary`),
  reviewChanges: async (f: { pending: boolean; entityType?: string; page?: number; size?: number }) =>
    paged<ContentChange>(await get(`${C}/review/changes`, clean(f))),
  markChangesChecked: (ids: number[]) => post<{ checked: number }>(`${C}/review/changes/checked`, { ids }),
  reviewHistory: (entityType: string, entityId: number) => get<ContentChange[]>(`${C}/review/history`, { entityType, entityId }),

  signCategories: () => get<SignCategoryAdmin[]>(`${C}/traffic-sign-categories`),
  createSignCategory: (d: SignCategoryDraft) => post<SignCategoryAdmin>(`${C}/traffic-sign-categories`, d),
  updateSignCategory: (id: number, d: SignCategoryDraft) => put<SignCategoryAdmin>(`${C}/traffic-sign-categories/${id}`, d),
  deactivateSignCategory: (id: number) => del(`${C}/traffic-sign-categories/${id}`),
  signs: (f: { categoryId?: number; sectionId?: number } = {}) => get<SignAdmin[]>(`${C}/traffic-signs`, clean(f)),
  createSign: (d: SignDraft) => post<SignAdmin>(`${C}/traffic-signs`, d),
  updateSign: (id: number, d: SignDraft) => put<SignAdmin>(`${C}/traffic-signs/${id}`, d),
  decideSign: (id: number, approved: boolean, note?: string) => put<SignAdmin>(`${C}/traffic-signs/${id}/approval`, { approved, note }),
  deactivateSign: (id: number) => del(`${C}/traffic-signs/${id}`),

  media: (prefix?: string) => get<MediaAdmin[]>(`${C}/media`, clean({ prefix })),
  uploadMedia: async (file: File, key?: string) => {
    const fd = new FormData();
    fd.append('file', file);
    if (key) fd.append('key', key);
    return unwrap<MediaAdmin>((await api.post(`${C}/media`, fd)).data);
  },

  contentSettings: () => get<ContentSettings>(`${C}/settings`),
  updateContentSettings: (s: Partial<ContentSettings>) => put<ContentSettings>(`${C}/settings`, s),

  coverage: (bookId?: number) => get<CoverageReport>(`${C}/coverage`, clean({ bookId })),
  releases: () => get<ReleaseAdmin[]>(`${C}/releases`),
  publishRelease: (notes?: string) => post<ReleaseAdmin[]>(`${C}/releases`, { notes }),
  importZip: async (file: File, dryRun: boolean, backofficeEdits?: BackofficeEditsChoice) => {
    const fd = new FormData();
    fd.append('file', file);
    const params = backofficeEdits ? { dryRun, backofficeEdits } : { dryRun };
    return unwrap<ImportReport>((await api.post(`${C}/import`, fd, { params })).data);
  },

  // ---------------------------------------------------------------- translations (ADMIN)
  translations: (entity: TranslationEntity, id: number) => get<TranslationView[]>(`/api/v1/admin/${entity}/${id}/translations`),
  putTranslation: (entity: TranslationEntity, id: number, lang: string, body: { status?: string; fields: Record<string, string | null> }) =>
    put<TranslationView>(`/api/v1/admin/${entity}/${id}/translations/${lang}`, body),
  deleteTranslation: (entity: TranslationEntity, id: number, lang: string) => del(`/api/v1/admin/${entity}/${id}/translations/${lang}`),
  translationCoverage: () => get<TranslationCoverage>('/api/v1/admin/translations/coverage'),

  // ---------------------------------------------------------------- reference data
  licenceCategories: () => get<LicenceCategory[]>('/api/v1/content/licence-categories', { lang: 'am' }),
  languages: () => get<LanguageAdmin[]>('/api/v1/admin/languages/list'),
  updateLanguage: (id: number, body: Partial<Pick<LanguageAdmin, 'isUiEnabled' | 'isContentEnabled' | 'sortOrder' | 'name' | 'nativeName'>>) =>
    patch<LanguageAdmin>(`/api/v1/admin/languages/${id}`, body),
  systemConfig: () => get<SystemConfigItem[]>('/api/v1/system/config'),
  updateSystemConfig: (key: string, value: string) => put<SystemConfigItem>(`/api/v1/system/config/${encodeURIComponent(key)}`, { configValue: value }),

  // ---------------------------------------------------------------- mock tests
  mockConfigs: () => get<MockTestConfigAdmin[]>('/api/v1/admin/mock-test-configs'),
  createMockConfig: (body: Partial<MockTestConfigAdmin>) => post<MockTestConfigAdmin>('/api/v1/admin/mock-test-configs', body),
  updateMockConfig: (id: number, body: Partial<MockTestConfigAdmin>) => patch<MockTestConfigAdmin>(`/api/v1/admin/mock-test-configs/${id}`, body),
  mockTests: async (f: { userId?: string; licenceCategoryId?: number; status?: string; page?: number; size?: number }) =>
    paged<MockTestAdmin>(await get('/api/v1/admin/mock-tests', clean(f))),

  // ---------------------------------------------------------------- billing
  packages: () => get<PackageAdmin[]>('/api/v1/admin/subscription-packages'),
  createPackage: (b: PackageWrite) => post<PackageAdmin>('/api/v1/admin/subscription-packages', b),
  updatePackage: (id: number, b: PackageWrite) => put<PackageAdmin>(`/api/v1/admin/subscription-packages/${id}`, b),
  reorderPackages: (ids: number[]) => put<PackageAdmin[]>('/api/v1/admin/subscription-packages/reorder', { ids }),
  setPackageActive: (id: number, active: boolean) =>
    post<PackageAdmin>(`/api/v1/admin/subscription-packages/${id}/${active ? 'activate' : 'deactivate'}`),
  deletePackage: (id: number) => del(`/api/v1/admin/subscription-packages/${id}`),

  payments: async (f: { status?: string; userId?: string; page?: number; size?: number }) =>
    paged<PaymentAdmin>(await get('/api/v1/admin/billing/payments', clean(f))),
  approvePayment: (id: number, reviewNote?: string, receivedAmountMinor?: number) =>
    post<PaymentAdmin>(`/api/v1/admin/billing/payments/${id}/approve`, { paymentId: id, reviewNote, receivedAmountMinor }),
  rejectPayment: (id: number, reviewNote?: string) => post<PaymentAdmin>(`/api/v1/admin/billing/payments/${id}/reject`, { paymentId: id, reviewNote }),
  /** Records a refund made by hand: the payment becomes refunded, its access is taken back, an owed commission is cancelled. */
  refundPayment: (id: number, reason: string, refundReference?: string) =>
    post<RefundResult>(`/api/v1/admin/billing/payments/${id}/refund`, { reason, refundReference }),
  billingSummary: (from?: string, to?: string, groupBy?: RevenueGroup) =>
    get<BillingSummary>('/api/v1/admin/billing/summary', clean({ from, to, groupBy })),
  /** Paid payments in the range as a CSV file (opens in Excel). */
  revenueCsv: async (from: string, to: string) =>
    (await api.get('/api/v1/admin/billing/revenue/export', { params: { from, to }, responseType: 'blob' })).data as Blob,

  paymentSettings: () => get<PaymentSettingsAdmin>('/api/v1/admin/billing/payment-settings'),
  setPaymentChannel: (channel: PaymentChannel, enabled: boolean) =>
    put<PaymentSettingsAdmin>(`/api/v1/admin/billing/payment-channels/${channel}`, { enabled }),
  updatePaymentMethod: (id: number, b: PaymentMethodWrite) => put<PaymentMethodAdmin>(`/api/v1/admin/billing/payment-methods/${id}`, b),
  addReceivingAccount: (methodId: number, b: ReceivingAccountWrite) =>
    post<ReceivingAccountAdmin>(`/api/v1/admin/billing/payment-methods/${methodId}/receiving-accounts`, b),
  updateReceivingAccount: (id: number, b: ReceivingAccountWrite) => put<ReceivingAccountAdmin>(`/api/v1/admin/billing/receiving-accounts/${id}`, b),
  deleteReceivingAccount: (id: number) => del(`/api/v1/admin/billing/receiving-accounts/${id}`),

  // ---------------------------------------------------------------- referrals (ADMIN)
  referralPartners: (status?: PartnerStatus) => get<ReferralPartnerAdmin[]>('/api/v1/admin/referrals/partners', clean({ status })),
  createReferralPartner: (b: ReferralPartnerWrite) => post<ReferralPartnerAdmin>('/api/v1/admin/referrals/partners', b),
  updateReferralPartner: (id: number, b: ReferralPartnerWrite) => put<ReferralPartnerAdmin>(`/api/v1/admin/referrals/partners/${id}`, b),
  setReferralPartnerStatus: (id: number, status: PartnerStatus) =>
    put<ReferralPartnerAdmin>(`/api/v1/admin/referrals/partners/${id}/status`, { status }),
  referralCommissions: (f: { partnerId?: number; status?: CommissionStatus } = {}) =>
    get<ReferralCommissionAdmin[]>('/api/v1/admin/referrals/commissions', clean(f)),
  markCommissionsPaid: (ids: number[], payoutReference: string) =>
    post<ReferralCommissionAdmin[]>('/api/v1/admin/referrals/commissions/mark-paid', { ids, payoutReference }),
  cancelCommission: (id: number, reason: string) => post<ReferralCommissionAdmin>(`/api/v1/admin/referrals/commissions/${id}/cancel`, { reason }),

  // ---------------------------------------------------------------- users
  users: async (f: { role?: string; status?: string; search?: string; page?: number; size?: number }) =>
    paged<UserListItem>(await get('/api/v1/admin/users', clean(f))),
  user: (id: string) => get<UserDetail>(`/api/v1/admin/users/${id}`),
  setUserRole: (id: string, role: string) => patch<UserDetail>(`/api/v1/admin/users/${id}/role`, { role }),
  setUserActive: (id: string, active: boolean) => patch<UserDetail>(`/api/v1/admin/users/${id}/status`, { active }),

  // ---------------------------------------------------------------- issues
  issues: async (f: IssueFilter) => paged<IssueRow>(await get('/api/v1/admin/issues', clean({ ...f }))),
  issue: (id: number) => get<IssueDetail>(`/api/v1/admin/issues/${id}`),
  issueStats: (from?: string) => get<IssueStats>('/api/v1/admin/issues/stats', clean({ from })),
  issueStaff: () => get<IssuePerson[]>('/api/v1/admin/issues/staff'),
  createIssue: (d: IssueDraft) => post<IssueDetail>('/api/v1/admin/issues', d),
  updateIssue: (id: number, d: IssueChange) => patch<IssueDetail>(`/api/v1/admin/issues/${id}`, d),
  addIssueNote: (id: number, body: string) => post<IssueDetail>(`/api/v1/admin/issues/${id}/notes`, { body }),
  addIssuePictures: async (id: number, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('images', f));
    return unwrap<IssueDetail>((await api.post(`/api/v1/admin/issues/${id}/images`, fd)).data);
  },
  removeIssuePicture: async (id: number, pictureId: number) =>
    unwrap<IssueDetail>((await api.delete(`/api/v1/admin/issues/${id}/images/${pictureId}`)).data),
  issuePicture: async (id: number, pictureId: number) =>
    (await api.get(`/api/v1/admin/issues/${id}/images/${pictureId}`, { responseType: 'blob' })).data as Blob,

  // ---------------------------------------------------------------- support inbox
  supportThreads: async (f: { status?: SupportStatus; page?: number; size?: number }) =>
    paged<SupportThread>(await get('/api/v1/admin/contact', clean(f))),
  replySupport: (id: number, message: string) => post<SupportThread>(`/api/v1/admin/contact/${id}/reply`, { message }),
  setSupportStatus: (id: number, status: SupportStatus) => patch<SupportThread>(`/api/v1/admin/contact/${id}/status`, { status }),

  devices: (userId: string) => get<DeviceAdmin[]>(`/api/v1/admin/users/${userId}/devices`),
  revokeDevice: (id: number) => post<DeviceAdmin>(`/api/v1/admin/devices/${id}/revoke`),
  restoreDevice: (id: number) => post<DeviceAdmin>(`/api/v1/admin/devices/${id}/restore`),
  activity: (userId: string) => get<UserActivity>(`/api/v1/admin/users/${userId}/activity`),
  entitlements: () => get<EntitlementAdmin[]>('/api/v1/admin/entitlements'),
  grantEntitlement: (b: { userId: string; type: 'subscription' | 'lifetime'; startsAt: string; expiresAt?: string | null; reason?: string }) =>
    post<EntitlementAdmin>('/api/v1/admin/entitlements/grant', b),
  setEntitlementStatus: (id: number, status: string) => patch<EntitlementAdmin>(`/api/v1/admin/entitlements/${id}/status`, { status }),
};

/** Server validation issues (400 CONTENT_VALIDATION → details [{file, code, reason}]). */
export function validationIssues(error: unknown): { file?: string; code?: string; reason: string }[] {
  const data = (error as { response?: { data?: { error?: { code?: string; details?: unknown; message?: string } } } })?.response?.data?.error;
  if (!data) return [];
  if (Array.isArray(data.details)) {
    return data.details.map((d) => (typeof d === 'string' ? { reason: d } : (d as { file?: string; code?: string; reason: string })));
  }
  return [];
}

/** A short, human message for any API error. */
export function errorText(error: unknown, fallback = 'Something went wrong'): string {
  const res = (error as { response?: { status?: number; data?: { message?: string; error?: { message?: string; details?: unknown } } } })?.response;
  if (!res) return (error as Error)?.message === 'Network Error' ? 'Cannot reach the server' : fallback;
  const issues = validationIssues(error);
  if (issues.length) return issues.map((i) => i.reason).join(' · ');
  if (res.status === 403) return res.data?.error?.message || 'You do not have permission for this action';
  return res.data?.error?.message || res.data?.message || fallback;
}
