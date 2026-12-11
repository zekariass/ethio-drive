/**
 * Helpers for the Book and Question editors (W-2, fork D): form models, client validation that mirrors the
 * server rules (CONTRACT §2, `QuestionRules`), and mapping of server CONTENT_VALIDATION reasons back to fields.
 *
 * Backend semantics confirmed against the running server:
 * - Text fields are language maps. A non-`am` language whose fields are all blank is **deleted**; `am` is required.
 * - Question `media`: `null`/absent keeps the stored image, `""` clears it. Option `media`: blank clears.
 * - Question `options`: the list replaces the stored one, matched by `id` (removed ones are soft-deleted).
 * - Question `explanation: {}` deletes the explanation.
 * - Section `isFree: null` + `inheritFree: true` clears back to "inherit from the chapter".
 * - Section `targetQuestions` can be set (≥ 0) but not cleared back to automatic (backend limitation).
 */
import type { LangMap, OptionDraft, QuestionAdmin, QuestionDraft, QuestionStatus, QuestionType } from './types';

export const ANSWER_LETTERS = ['ሀ', 'ለ', 'ሐ', 'መ', 'ሠ'] as const;
export const HARD_MAX_OPTIONS = 5;
export const TRUE_FALSE_TEXTS = ['እውነት', 'ሀሰት'] as const;

export const STATUS_LABEL: Record<QuestionStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  published: 'Published',
};

export const TYPE_LABEL: Record<QuestionType, string> = {
  SINGLE_CHOICE: 'Single choice',
  TRUE_FALSE: 'True / false',
};

let keySeq = 0;
export const newKey = () => `k${++keySeq}`;

export interface OptionForm {
  key: string;
  id?: number;
  text: LangMap;
  correct: boolean;
  media: string | null;
  mediaUrl?: string | null;
}

export interface QuestionForm {
  id?: number;
  code: string;
  type: QuestionType;
  topicId?: number;
  sectionIds: number[];
  difficulty: number;
  shuffleOptions: boolean;
  media: string | null;
  mediaUrl?: string | null;
  status: QuestionStatus;
  sourceRef: string;
  active: boolean;
  text: LangMap;
  options: OptionForm[];
  explanation: LangMap;
}

export function blankOption(): OptionForm {
  return { key: newKey(), text: { am: '' }, correct: false, media: null };
}

export function emptyQuestion(p: { topicId?: number; sectionIds?: number[]; type?: QuestionType; difficulty?: number } = {}): QuestionForm {
  const type = p.type ?? 'SINGLE_CHOICE';
  return {
    code: '',
    type,
    topicId: p.topicId,
    sectionIds: p.sectionIds ?? [],
    difficulty: p.difficulty ?? 1,
    shuffleOptions: type !== 'TRUE_FALSE',
    media: null,
    status: 'draft',
    sourceRef: '',
    active: true,
    text: { am: '' },
    options:
      type === 'TRUE_FALSE'
        ? TRUE_FALSE_TEXTS.map((t, i) => ({ key: newKey(), text: { am: t }, correct: i === 0, media: null }))
        : [blankOption(), blankOption(), blankOption()].map((o, i) => ({ ...o, correct: i === 0 })),
    explanation: { am: '' },
  };
}

export function formFromQuestion(q: QuestionAdmin): QuestionForm {
  return {
    id: q.id,
    code: q.code,
    type: q.type,
    topicId: q.topicId,
    sectionIds: q.sectionIds ?? [],
    difficulty: q.difficulty ?? 1,
    shuffleOptions: q.type === 'TRUE_FALSE' ? false : q.shuffleOptions !== false,
    media: q.media ?? null,
    mediaUrl: q.mediaUrl ?? null,
    status: q.status,
    sourceRef: q.sourceRef ?? '',
    active: q.active !== false,
    text: { am: '', ...q.text },
    options: [...(q.options ?? [])]
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((o) => ({ key: newKey(), id: o.id, text: { am: '', ...o.text }, correct: !!o.correct, media: o.media ?? null, mediaUrl: o.mediaUrl ?? null })),
    explanation: { am: '', ...(q.explanation ?? {}) },
  };
}

const hasText = (m: LangMap | undefined) => Object.values(m ?? {}).some((v) => !!v && v.trim() !== '');

/** Request body. Every language present in the form is sent; blank non-am languages are removed by the server. */
export function draftFromForm(f: QuestionForm, status?: QuestionStatus): QuestionDraft {
  const options: OptionDraft[] = f.options.map((o) => ({
    ...(o.id ? { id: o.id } : {}),
    text: trimMap(o.text),
    correct: o.correct,
    media: o.media ?? '',
  }));
  return {
    ...(f.code.trim() ? { code: f.code.trim() } : {}),
    type: f.type,
    topicId: f.topicId,
    sectionIds: f.sectionIds,
    difficulty: f.difficulty,
    shuffleOptions: f.type === 'TRUE_FALSE' ? false : f.shuffleOptions,
    media: f.media ?? '',
    status: status ?? f.status,
    sourceRef: f.sourceRef.trim() || undefined,
    active: f.active,
    text: trimMap(f.text),
    options,
    explanation: hasText(f.explanation) ? trimMap(f.explanation) : {},
  };
}

export function trimMap(m: LangMap): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(m)) out[k] = (v ?? '').trim();
  return out;
}

/** Option texts that refer to other options ("ሀ ና ለ", "ሁሉም", "መልስ የለም", "all of the above"). */
const REFERENCE_RE =
  /([ሀለሐመሠ]\s*(ና|እና|and|,|፣)\s*[ሀለሐመሠ])|ሁሉም|ሁለቱም|መልስ\s*የለም|ከላይ\s*ያሉት|ከተጠቀሱት|all of the above|none of the above|both of the above|\bboth\b/i;

export function referencesOtherOptions(f: QuestionForm): boolean {
  return f.options.some((o) => Object.values(o.text).some((t) => !!t && REFERENCE_RE.test(t)));
}

// ------------------------------------------------------------------ validation

export type IssueTarget = 'text' | 'options' | 'topic' | 'sections' | 'explanation' | 'media' | 'code' | 'general' | `option:${number}`;

export interface Issue {
  target: IssueTarget;
  message: string;
}

/**
 * Client copy of `QuestionRules.validate` (admin mode: sections required for published; we require them always,
 * because coverage counts by section and every imported question has one).
 */
export function validateQuestion(f: QuestionForm, maxOptions: number, targetStatus: QuestionStatus = f.status): Issue[] {
  const issues: Issue[] = [];
  const max = Math.min(Math.max(maxOptions, 2), HARD_MAX_OPTIONS);
  if (!f.text.am?.trim()) issues.push({ target: 'text', message: 'Amharic question text is required' });
  for (const [lang, v] of Object.entries(f.text)) {
    if (lang !== 'am' && v?.trim() && !f.text.am?.trim()) issues.push({ target: 'text', message: `${lang} text needs the Amharic source first` });
  }
  if (!f.topicId) issues.push({ target: 'topic', message: 'Choose a topic' });
  if (f.sectionIds.length === 0) issues.push({ target: 'sections', message: 'Link at least one book section' });

  const n = f.options.length;
  if (f.type === 'TRUE_FALSE') {
    if (n !== 2) issues.push({ target: 'options', message: `True/false needs exactly 2 options (has ${n})` });
  } else if (n < 2 || n > max) {
    issues.push({ target: 'options', message: `Needs 2–${max} options (has ${n})` });
  }
  const correct = f.options.filter((o) => o.correct).length;
  if (correct !== 1) issues.push({ target: 'options', message: correct === 0 ? 'Mark the correct option' : 'Only one option can be correct' });

  const seen: Record<string, Map<string, number>> = {};
  f.options.forEach((o, i) => {
    if (!o.text.am?.trim() && !o.media) issues.push({ target: `option:${i}`, message: `Option ${ANSWER_LETTERS[i] ?? i + 1}: Amharic text (or an image) is required` });
    for (const [lang, v] of Object.entries(o.text)) {
      const norm = (v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (!norm) continue;
      const m = (seen[lang] ??= new Map());
      if (m.has(norm)) {
        issues.push({ target: `option:${i}`, message: `Option ${ANSWER_LETTERS[i] ?? i + 1} repeats option ${ANSWER_LETTERS[m.get(norm)!] ?? ''} [${lang}]` });
      } else m.set(norm, i);
    }
  });

  if (targetStatus === 'published' && !f.explanation.am?.trim()) {
    issues.push({ target: 'explanation', message: 'A published question needs an Amharic explanation' });
  }
  if (!f.explanation.am?.trim() && Object.entries(f.explanation).some(([l, v]) => l !== 'am' && v?.trim())) {
    issues.push({ target: 'explanation', message: 'Translated explanation needs the Amharic explanation first' });
  }
  return issues;
}

/** Maps a server reason ("option 2: …", "text.am is required", …) to the field it concerns. */
export function targetOfReason(reason: string): IssueTarget {
  const r = reason.toLowerCase();
  const m = /^option (\d+)/.exec(r);
  if (m) return `option:${Number(m[1]) - 1}`;
  if (r.startsWith('text') || r.includes('question text')) return 'text';
  if (r.startsWith('explanation')) return 'explanation';
  if (r.includes('section')) return 'sections';
  if (r.startsWith('topic') || r.includes("topic '")) return 'topic';
  if (r.includes('option') || r.startsWith('true_false') || r.startsWith('needs')) return 'options';
  if (r.startsWith('media')) return 'media';
  if (r.includes('code')) return 'code';
  return 'general';
}

export function issuesFor(issues: Issue[], target: IssueTarget): string[] {
  return issues.filter((i) => i.target === target).map((i) => i.message);
}

/** Pick the language text for the preview, falling back to Amharic like the server does. */
export function pick(m: LangMap | undefined, lang: string): string {
  return (m?.[lang]?.trim() ? m[lang] : m?.am) ?? '';
}

/** Parent number of a section number ("1.1.2" → "1.1"); null for a chapter-level number. */
export function parentNumber(n: string): string | null {
  const i = n.lastIndexOf('.');
  return i < 0 ? null : n.slice(0, i);
}

export const SECTION_NUMBER_RE = /^\d+(\.\d+)+$/;
