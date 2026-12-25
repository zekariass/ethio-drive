/**
 * Learner API on the BE-2 content endpoints (CONTRACT §1, §5, §7).
 * Every text field is already resolved by the server to one language (`?lang`, then Accept-Language);
 * `fallback: true` marks an Amharic fallback.
 */
import api from './client';
import { useContentLanguageStore } from '@/lib/store/content-language-store';

// ------------------------------------------------------------------ types

export interface Topic {
  id: number;
  code: string;
  parentId?: number | null;
  name: string;
  description?: string | null;
  icon?: string | null;
  sort?: number;
  isFree?: boolean;
  questionCount?: number;
  licenceCategoryIds?: number[];
  sectionIds?: number[];
  fallback?: boolean;
  children?: Topic[];
}

export interface TopicProgress {
  topicId: number;
  answered: number;
  correct: number;
  total: number;
}

export interface LearnOption {
  id: number;
  text: string;
  mediaKey?: string | null;
  mediaUrl?: string | null;
  isCorrect?: boolean;
  fallback?: boolean;
}

export interface LearnQuestion {
  id: number;
  code?: string;
  topicId?: number;
  type?: 'SINGLE_CHOICE' | 'TRUE_FALSE' | string;
  text: string;
  mediaKey?: string | null;
  mediaUrl?: string | null;
  options: LearnOption[];
  fallback?: boolean;
}

export interface TopicQuestions {
  topicId: number;
  topicCode: string;
  isFree: boolean;
  total: number;
  questions: LearnQuestion[];
}

/** Where a question or sign is taught: "Chapter {bookNumber} · Lesson {lesson}". */
export interface LessonRef {
  id: number;
  bookNumber: string;
  lesson: number;
}

export interface AnswerResult {
  isCorrect: boolean;
  correctOptionId: number | null;
  explanation?: string | null;
  sections?: LessonRef[];
}

export interface FlagView {
  questionId: number;
  questionCode?: string;
  topicId?: number;
  text: string;
  mediaUrl?: string | null;
  flaggedAt?: string;
}

export interface Page<T> {
  content: T[];
  page: { number: number; size: number; totalElements: number; totalPages: number };
}

export interface SectionNode {
  id: number;
  bookId: number;
  parentId?: number | null;
  /** Place in the chapter's reading order (1, 2, 3 …). */
  lesson: number;
  title: string;
  sort?: number;
  isFree?: boolean;
  locked?: boolean;
  fallback?: boolean;
  children?: SectionNode[];
}

export interface Book {
  id: number;
  code: string;
  number: string;
  title: string;
  description?: string | null;
  sort?: number;
  isFree?: boolean;
  sectionCount?: number;
  /** Sections free on their own in a paid chapter ("partly free"). */
  freeSectionCount?: number;
  fallback?: boolean;
  sections?: SectionNode[];
}

export interface SectionRef {
  id: number;
  lesson: number;
  title: string;
}

export interface Section {
  id: number;
  bookId: number;
  bookCode?: string;
  bookNumber: string;
  parentId?: number | null;
  lesson: number;
  title: string;
  isFree?: boolean;
  locked?: boolean;
  bodyMd?: string | null;
  mediaBaseUrl?: string | null;
  questionCount?: number;
  topicIds?: number[];
  previous?: SectionRef | null;
  next?: SectionRef | null;
  fallback?: boolean;
}

export interface Sign {
  id: number;
  categoryId: number;
  code?: string;
  name?: string | null;
  description?: string | null;
  mediaKey?: string | null;
  mediaUrl?: string | null;
  sectionId?: number | null;
  section?: LessonRef | null;
  sort?: number;
  fallback?: boolean;
  /** Free when its handbook section is free. */
  isFree?: boolean;
  /** Premium and not unlocked for this user: no picture and no meaning in the answer. */
  locked?: boolean;
}

export interface SignCategory {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  sort?: number;
  mediaKey?: string | null;
  mediaUrl?: string | null;
  fallback?: boolean;
  signs?: Sign[];
}

export interface LearnLicenceCategory {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  sort?: number;
  isDefault?: boolean;
  questionCount?: number;
}

export interface MockEligibility {
  premium: boolean;
  freeMockTestsRemaining: number;
  canStart: boolean;
}

export interface MockSession {
  sessionId: number;
  licenceCategoryId: number;
  configId?: number;
  status: string;
  totalQuestions: number;
  durationMinutes: number;
  passMark: number;
  startedAt: string;
  expiresAt: string;
  freeMockTest?: boolean;
  questions?: LearnQuestion[];
}

export interface MockResultItem {
  order: number;
  questionId: number;
  text: string;
  mediaKey?: string | null;
  mediaUrl?: string | null;
  type?: string;
  topicId?: number;
  options: LearnOption[];
  selectedOptionId?: number | null;
  correctOptionId?: number | null;
  isCorrect: boolean;
  explanation?: string | null;
  sections?: LessonRef[];
}

export interface MockResult {
  sessionId: number;
  licenceCategoryId: number;
  status: string;
  score: number;
  totalQuestions: number;
  passMark: number;
  passed: boolean;
  durationSec?: number | null;
  startedAt?: string;
  completedAt?: string;
  items?: MockResultItem[];
}

export interface MockSummary {
  sessionId: number;
  licenceCategoryId: number;
  status: string;
  score?: number | null;
  totalQuestions: number;
  passMark: number;
  passed: boolean;
  durationSec?: number | null;
  startedAt?: string;
  completedAt?: string | null;
  expiresAt?: string | null;
}

// ------------------------------------------------------------------ helpers

/** The content-language chip selection, if any (otherwise the server uses Accept-Language = UI locale). */
function langParam(): { lang?: string } {
  const lang = useContentLanguageStore.getState().language;
  return lang ? { lang } : {};
}

function unwrap<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'data' in body && 'success' in body) return (body as { data: T }).data;
  return body as T;
}

function clean(params: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

const get = async <T>(url: string, params: Record<string, unknown> = {}) =>
  unwrap<T>((await api.get(url, { params: clean({ ...langParam(), ...params }) })).data);
const post = async <T>(url: string, body?: unknown) =>
  unwrap<T>((await api.post(url, body ?? {}, { params: clean(langParam()) })).data);

/** Error code from `{error:{code}}`; '' when absent. */
export function apiErrorCode(err: unknown): string {
  const data = (err as { response?: { data?: { error?: { code?: string } } } })?.response?.data;
  return data?.error?.code ?? '';
}

export function apiErrorText(err: unknown): string | undefined {
  const data = (err as { response?: { data?: { error?: { message?: string }; message?: string } } })?.response?.data;
  return data?.error?.message || data?.message || undefined;
}

/** Flattens a two-level topic tree; children keep their parentId. */
export function flattenTopics(tree: Topic[]): Topic[] {
  const out: Topic[] = [];
  for (const t of tree) {
    out.push(t);
    for (const c of t.children ?? []) out.push({ ...c, parentId: c.parentId ?? t.id });
  }
  return out;
}

// ------------------------------------------------------------------ API

export const learnApi = {
  licenceCategories: () => get<LearnLicenceCategory[]>('/api/v1/content/licence-categories'),

  topics: (licenceCategoryId?: number | null) => get<Topic[]>('/api/v1/content/topics', { licenceCategoryId }),
  progress: () => get<TopicProgress[]>('/api/v1/practice/progress'),
  topicQuestions: (topicId: number, licenceCategoryId?: number | null, shuffle = true) =>
    get<TopicQuestions>(`/api/v1/practice/topics/${topicId}/questions`, { licenceCategoryId, shuffle }),
  answer: (questionId: number, selectedOptionId: number, timeMs?: number) =>
    post<AnswerResult>('/api/v1/practice/answer', { questionId, selectedOptionId, timeMs }),

  flags: (page = 0, size = 20) => get<Page<FlagView>>('/api/v1/flags', { page, size }),
  flag: async (questionId: number) => {
    await api.post(`/api/v1/flags/${questionId}`);
  },
  unflag: async (questionId: number) => {
    await api.delete(`/api/v1/flags/${questionId}`);
  },

  books: (licenceCategoryId?: number | null) => get<Book[]>('/api/v1/content/books', { licenceCategoryId }),
  book: (idOrCode: string | number, licenceCategoryId?: number | null) =>
    get<Book>(`/api/v1/content/books/${encodeURIComponent(String(idOrCode))}`, { licenceCategoryId }),
  section: (idOrNumber: string | number) => get<Section>(`/api/v1/content/sections/${encodeURIComponent(String(idOrNumber))}`),

  trafficSigns: () => get<SignCategory[]>('/api/v1/content/traffic-signs'),
  trafficSign: (id: number) => get<Sign>(`/api/v1/content/traffic-signs/${id}`),

  mockEligibility: () => get<MockEligibility>('/api/v1/mock-tests/eligibility'),
  mockStart: (licenceCategoryId?: number | null) =>
    post<MockSession>('/api/v1/mock-tests/start', clean({ licenceCategoryId })),
  mockSession: (sessionId: number) => get<MockSession>(`/api/v1/mock-tests/${sessionId}`),
  mockSubmit: (sessionId: number, answers: { questionId: number; selectedOptionId: number }[], durationSec?: number) =>
    post<MockResult>(`/api/v1/mock-tests/${sessionId}/submit`, { answers, durationSec }),
  mockResults: (sessionId: number) => get<MockResult>(`/api/v1/mock-tests/${sessionId}/results`),
  mockAbandon: (sessionId: number) => post<void>(`/api/v1/mock-tests/${sessionId}/abandon`),
  mockHistory: (page = 0, size = 10, status = 'completed') =>
    get<Page<MockSummary>>('/api/v1/mock-tests', { status, page, size }),
};
