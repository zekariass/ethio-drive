'use client';

import * as React from 'react';
import {
  AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, CircleDot, Eye, EyeOff, ImageIcon, MessageSquareWarning, Plus,
  Save, Send, Shuffle, Trash2, Undo2, X,
} from 'lucide-react';
import { Link, useRouter } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toaster';
import { adminApi, errorText, validationIssues } from '@/lib/admin/api';
import type { ContentChange, QuestionStatus, QuestionType, TranslationView } from '@/lib/admin/types';
import { flattenTopics, useBookTree, useContentSettings, useTopics } from '@/lib/admin/ref-data';
import { actionLabel, changeNote, notifyReviewChanged, roleLabel, useStaffRole } from '@/lib/admin/staff';
import {
  ANSWER_LETTERS, HARD_MAX_OPTIONS, STATUS_LABEL, TRUE_FALSE_TEXTS, blankOption, draftFromForm, emptyQuestion,
  formFromQuestion, issuesFor, newKey, referencesOtherOptions, targetOfReason, validateQuestion, type Issue,
  type QuestionForm,
} from '@/lib/admin/editors';
import {
  AInput, ASelect, ATextarea, ConfirmDialog, Field, Kbd, PageHeader, Panel, Spinner, StatusPill, Toggle, fmtDate,
  useSaveShortcut, useUnsavedGuard,
} from '@/components/backoffice/kit';
import { LangTabs, MediaField, MediaPickerDialog, MediaThumb, SectionPicker } from '@/components/backoffice/pickers';
import { MarkdownEditor } from '@/components/backoffice/markdown-editor';
import { QuestionPreview } from './question-preview';

const FLOW: QuestionStatus[] = ['draft', 'in_review', 'published'];
/** Change-log actions that move a question between statuses. */
const STATUS_ACTIONS = new Set(['submit', 'approve', 'return', 'publish', 'unpublish', 'status']);

interface Props {
  /** Initial form (from the server for edits, or a blank pre-filled one). */
  initial: QuestionForm;
}

export function QuestionEditor({ initial }: Props) {
  const router = useRouter();
  const isNew = !initial.id;
  const { maxOptions } = useContentSettings();
  const max = Math.min(Math.max(maxOptions, 2), HARD_MAX_OPTIONS);
  const { topics } = useTopics();
  const flatTopics = React.useMemo(() => flattenTopics(topics), [topics]);
  const { sections } = useBookTree();
  const sectionNumbers = React.useMemo(() => new Map(sections.map((s) => [s.id, s.number])), [sections]);

  const [form, setForm] = React.useState<QuestionForm>(initial);
  const [baseline, setBaseline] = React.useState(() => JSON.stringify(draftFromForm(initial)));
  const [lang, setLang] = React.useState('am');
  const [saving, setSaving] = React.useState<null | 'save' | 'status'>(null);
  const [serverIssues, setServerIssues] = React.useState<Issue[]>([]);
  const [explErrors, setExplErrors] = React.useState<string[]>([]);
  const [confirmDeactivate, setConfirmDeactivate] = React.useState(false);
  const [shuffleTouched, setShuffleTouched] = React.useState(!isNew);
  const [showPreview, setShowPreview] = React.useState(true);
  const [translations, setTranslations] = React.useState<TranslationView[] | null>(null);
  const [history, setHistory] = React.useState<ContentChange[] | null>(null);
  const [sendBackOpen, setSendBackOpen] = React.useState(false);
  const [sendBackNote, setSendBackNote] = React.useState('');
  const textRef = React.useRef<HTMLTextAreaElement>(null);
  const { isAdmin, isDataEntry } = useStaffRole();
  /** Content staff edit a live question → the server sends it back to review. */
  const liveForStaff = isDataEntry && !isNew && form.status === 'published';
  const flow = isAdmin ? FLOW : FLOW.filter((s) => s !== 'published' || form.status === 'published');

  const dirty = JSON.stringify(draftFromForm(form)) !== baseline;
  useUnsavedGuard(dirty);

  // Change history of this question (both roles); reloads after every save or status change.
  React.useEffect(() => {
    if (!form.id) return;
    let cancelled = false;
    adminApi
      .reviewHistory('question', form.id)
      .then((h) => !cancelled && setHistory(h))
      .catch(() => !cancelled && setHistory(null));
    return () => {
      cancelled = true;
    };
  }, [form.id, baseline]);
  // The admin's note stays visible while the writer edits the draft (until the next status move).
  const lastMove = history?.find((h) => STATUS_ACTIONS.has(h.action));
  const lastReturn = form.status === 'draft' && lastMove?.action === 'return' ? lastMove : null;

  // Load translation statuses (ADMIN only; DATA_ENTRY gets 403 → hidden)
  React.useEffect(() => {
    if (!form.id) return;
    let cancelled = false;
    adminApi
      .translations('questions', form.id)
      .then((t) => !cancelled && setTranslations(t))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [form.id, baseline]);

  const update = (patch: Partial<QuestionForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setServerIssues([]);
  };
  const updateOption = (i: number, patch: Partial<QuestionForm['options'][number]>) => {
    const next = { ...form, options: form.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) };
    if (patch.text && !shuffleTouched && next.shuffleOptions && next.type !== 'TRUE_FALSE' && referencesOtherOptions(next)) {
      next.shuffleOptions = false;
      toast.info('Shuffle turned off', 'An option refers to other options (ሀ ና ለ / ሁሉም / መልስ የለም).');
    }
    setForm(next);
    setServerIssues([]);
  };
  const setCorrect = (i: number) => setForm((f) => ({ ...f, options: f.options.map((o, j) => ({ ...o, correct: j === i })) }));
  const moveOption = (i: number, d: -1 | 1) =>
    setForm((f) => {
      const o = [...f.options];
      const j = i + d;
      if (j < 0 || j >= o.length) return f;
      [o[i], o[j]] = [o[j], o[i]];
      return { ...f, options: o };
    });
  const removeOption = (i: number) =>
    setForm((f) => {
      const wasCorrect = f.options[i].correct;
      const o = f.options.filter((_, j) => j !== i);
      if (wasCorrect && o.length) o[0] = { ...o[0], correct: true };
      return { ...f, options: o };
    });

  const setType = (type: QuestionType) => {
    if (type === form.type) return;
    if (type === 'TRUE_FALSE') {
      // Keep the first two option ids (attempt history), replace the texts with እውነት / ሀሰት.
      const keep = form.options.slice(0, 2);
      const correctIdx = Math.max(0, keep.findIndex((o) => o.correct));
      const opts = TRUE_FALSE_TEXTS.map((t, i) => ({
        key: keep[i]?.key ?? newKey(),
        id: keep[i]?.id,
        text: { am: t },
        correct: i === correctIdx,
        media: null,
      }));
      update({ type, options: opts, shuffleOptions: false });
    } else {
      update({ type, shuffleOptions: true, options: form.options.length < 3 ? [...form.options, blankOption()] : form.options });
    }
  };

  // Auto-suggest: turn shuffling off when an option refers to other options (until the editor touches the toggle).
  const refs = referencesOtherOptions(form);

  const issuesFor_ = (status: QuestionStatus): Issue[] => [
    ...validateQuestion(form, maxOptions, status),
    ...explErrors.map((m) => ({ target: 'explanation' as const, message: m })),
  ];
  const issues = issuesFor_(form.status);
  const publishIssues = issuesFor_('published');
  const all = [...issues, ...serverIssues];
  const fieldErrors = (t: Parameters<typeof issuesFor>[1]) => issuesFor(all, t);

  /** Saves the form; resolves true when the server accepted it. */
  const save = async (opts: { status?: QuestionStatus; andNew?: boolean } = {}): Promise<boolean> => {
    if (saving) return false;
    const status = opts.status ?? form.status;
    if (!isAdmin && status === 'published' && !liveForStaff) {
      toast.error('Only an admin can publish questions', 'Submit it for review instead.');
      return false;
    }
    // A live question edited by content staff goes back to review (the server does the same).
    const sendStatus: QuestionStatus = liveForStaff && status === 'published' ? 'in_review' : status;
    const blocking = issuesFor_(sendStatus);
    if (blocking.length) {
      toast.error(`Cannot save: ${blocking.length} problem${blocking.length > 1 ? 's' : ''}`, blocking[0].message);
      return false;
    }
    if (!isNew && !dirty && status === form.status && !opts.andNew) {
      toast.info('No changes to save');
      return true;
    }
    setSaving(opts.status && opts.status !== form.status ? 'status' : 'save');
    try {
      const body = draftFromForm(form, sendStatus);
      const saved = form.id ? await adminApi.updateQuestion(form.id, body) : await adminApi.createQuestion(body);
      setServerIssues([]);
      notifyReviewChanged();
      if (form.status === 'published' && saved.status === 'in_review') {
        toast.success(`Saved ${saved.code}`, 'Sent to an admin for review. Learners will see the change once it is approved.');
      } else {
        toast.success(isNew ? `Created ${saved.code}` : `Saved ${saved.code}`, status !== initial.status || opts.status ? STATUS_LABEL[saved.status] : undefined);
      }
      if (opts.andNew) {
        const next = emptyQuestion({ topicId: form.topicId, sectionIds: form.sectionIds, type: form.type, difficulty: form.difficulty });
        if (isNew) {
          setForm(next);
          setBaseline(JSON.stringify(draftFromForm(next)));
          setShuffleTouched(false);
          setLang('am');
          requestAnimationFrame(() => textRef.current?.focus());
        } else {
          router.push(`/backoffice/content/questions/new?${new URLSearchParams({ sectionId: String(form.sectionIds[0] ?? ''), topicId: String(form.topicId ?? '') })}`);
        }
        return true;
      }
      const f = formFromQuestion(saved);
      setForm(f);
      setBaseline(JSON.stringify(draftFromForm(f)));
      if (isNew) router.replace(`/backoffice/content/questions/${saved.id}`);
      return true;
    } catch (e) {
      const vi = validationIssues(e);
      if (vi.length) {
        setServerIssues(vi.map((i) => ({ target: targetOfReason(i.reason), message: i.reason })));
        toast.error('The server rejected the question', vi.map((i) => i.reason).join(' · '));
      } else toast.error('Save failed', errorText(e));
      return false;
    } finally {
      setSaving(null);
    }
  };

  /**
   * Moves the question to another status. Unsaved edits are saved first. `note` is kept in the change log
   * (an admin's reason when sending a question back).
   */
  const changeStatus = async (status: QuestionStatus, note?: string) => {
    if (isNew) {
      await save({ status });
      return;
    }
    if (!form.id || saving) return;
    if (!isAdmin && (status === 'published' || form.status === 'published')) {
      toast.error('Only an admin can do this', status === 'published' ? 'Submit it for review instead.' : 'Edit the question instead: the edit goes to review.');
      return;
    }
    const blocking = issuesFor_(status);
    if (blocking.length) {
      toast.error(`Cannot move to ${STATUS_LABEL[status]}`, blocking[0].message);
      return;
    }
    if (dirty && !(await save())) return;
    setSaving('status');
    try {
      const saved = await adminApi.setQuestionStatus(form.id, status, note);
      const f = formFromQuestion(saved);
      setForm(f);
      setBaseline(JSON.stringify(draftFromForm(f)));
      notifyReviewChanged();
      const approved = form.status === 'in_review' && saved.status === 'published';
      const returned = isAdmin && form.status === 'in_review' && saved.status === 'draft';
      toast.success(
        approved ? `${saved.code} approved` : returned ? `${saved.code} sent back to draft` : `${saved.code} → ${STATUS_LABEL[saved.status]}`,
        approved ? 'Live on the website now; the app gets it with the next release.' : saved.status === 'in_review' ? 'An admin will review it.' : undefined,
      );
    } catch (e) {
      const vi = validationIssues(e);
      if (vi.length) setServerIssues(vi.map((i) => ({ target: targetOfReason(i.reason), message: i.reason })));
      toast.error('Status change failed', errorText(e));
    } finally {
      setSaving(null);
    }
  };

  const setActive = async (active: boolean) => {
    if (!form.id) return;
    try {
      if (!active) await adminApi.deactivateQuestion(form.id);
      else await adminApi.updateQuestion(form.id, { ...draftFromForm(form), active: true });
      const f = { ...form, active };
      setForm(f);
      setBaseline(JSON.stringify(draftFromForm(f)));
      toast.success(active ? 'Question reactivated' : 'Question deactivated', active ? undefined : 'Learners no longer see it. You can reactivate it any time.');
    } catch (e) {
      toast.error('Failed', errorText(e));
    }
  };

  useSaveShortcut(() => void save());
  React.useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void save({ andNew: true });
      } else if (e.altKey && /^[1-5]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        if (i < form.options.length) {
          e.preventDefault();
          setCorrect(i);
        }
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const confirmLeave = (e: React.MouseEvent) => {
    if (dirty && !window.confirm('Discard unsaved changes?')) e.preventDefault();
  };

  const firstSection = sectionNumbers.get(form.sectionIds[0] ?? -1);
  const mediaPrefix = firstSection ? `questions/${firstSection}/` : 'questions/';
  const linkedSections = sections.filter((s) => form.sectionIds.includes(s.id)).map((s) => ({ id: s.id, number: s.number }));
  const editingSource = lang === 'am';
  const trStatus = (l: string) => translations?.find((t) => t.lang === l);

  return (
    <div className="pb-16">
      <PageHeader
        back={
          <Link href="/backoffice/content/questions" onClick={confirmLeave} className="mb-1 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Questions
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-2">
            {isNew ? 'New question' : <span className="font-mono text-xl">{form.code}</span>}
            {!isNew && <StatusPill status={form.status} label={STATUS_LABEL[form.status]} />}
            {!form.active && <StatusPill status="inactive" label="inactive" />}
            {dirty && <span className="rounded-full bg-highlight-soft px-2 py-0.5 text-[11px] font-semibold text-highlight-soft-foreground">unsaved</span>}
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span><Kbd>Ctrl</Kbd>+<Kbd>S</Kbd> save</span>
            <span><Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd> save &amp; next</span>
            <span><Kbd>Alt</Kbd>+<Kbd>1</Kbd>…<Kbd>5</Kbd> mark correct</span>
          </span>
        }
        actions={
          <>
            {!isNew && !(form.active && liveForStaff) && (
              <Button variant="ghost" size="sm" onClick={() => (form.active ? setConfirmDeactivate(true) : void setActive(true))}>
                {form.active ? <><Trash2 /> Deactivate</> : <><Undo2 /> Reactivate</>}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => void save({ andNew: true })} disabled={!!saving}>
              <Plus /> Save &amp; next
            </Button>
            <Button size="sm" onClick={() => void save()} disabled={!!saving || (!isNew && !dirty)}>
              {saving === 'save' ? <Spinner /> : <Save />} {isNew ? `Save as ${STATUS_LABEL[form.status].toLowerCase()}` : 'Save'}
            </Button>
          </>
        }
      />

      {/* Status workflow */}
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-card">
        <ol className="flex items-center gap-1 text-xs font-semibold">
          {flow.map((s, i) => {
            const active = form.status === s;
            const done = flow.indexOf(form.status) > i;
            return (
              <li key={s} className="flex items-center gap-1">
                {i > 0 && <span className={cn('h-px w-5', done || active ? 'bg-primary' : 'bg-border')} />}
                {isNew ? (
                  <button
                    type="button"
                    onClick={() => update({ status: s })}
                    className={cn('rounded-full px-2.5 py-1', active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground')}
                    aria-pressed={active}
                  >
                    {STATUS_LABEL[s]}
                  </button>
                ) : (
                  <span className={cn('rounded-full px-2.5 py-1', active ? 'bg-primary text-primary-foreground' : done ? 'bg-primary-soft text-primary-soft-foreground' : 'bg-muted text-muted-foreground')}>
                    {STATUS_LABEL[s]}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <span className="text-xs text-muted-foreground">
          {isNew
            ? isAdmin
              ? 'Initial status. Only published questions count for coverage and reach learners.'
              : 'New questions start as drafts. Submit for review when ready; an admin publishes them.'
            : isAdmin
              ? 'Only published questions reach learners.'
              : 'Only published questions reach learners. An admin approves questions in review.'}
        </span>
        <div className="ms-auto flex flex-wrap gap-2">
          {form.status === 'draft' && (
            <Button size="sm" variant={isAdmin ? 'outline' : 'soft'} onClick={() => void changeStatus('in_review')} disabled={!!saving}>
              <Send /> {isNew ? 'Save for review' : isAdmin ? 'Send to review' : dirty ? 'Save & submit for review' : 'Submit for review'}
            </Button>
          )}
          {isAdmin && form.status === 'in_review' && !isNew && (
            <>
              <Button size="sm" variant="outline" onClick={() => { setSendBackNote(''); setSendBackOpen(true); }} disabled={!!saving}>
                <Undo2 /> Send back
              </Button>
              <Button size="sm" onClick={() => void changeStatus('published')} disabled={!!saving || publishIssues.length > 0} title={publishIssues[0]?.message}>
                {saving === 'status' ? <Spinner /> : <CheckCircle2 />} {dirty ? 'Save & approve' : 'Approve'}
              </Button>
            </>
          )}
          {isAdmin && form.status !== 'published' && (isNew || form.status !== 'in_review') && (
            <Button size="sm" variant="soft" onClick={() => void changeStatus('published')} disabled={!!saving || publishIssues.length > 0} title={publishIssues[0]?.message}>
              {saving === 'status' ? <Spinner /> : <CheckCircle2 />} {isNew || dirty ? 'Save & publish' : 'Publish'}
            </Button>
          )}
          {isAdmin && form.status === 'published' && !isNew && (
            <Button size="sm" variant="ghost" onClick={() => void changeStatus('draft')} disabled={!!saving}>
              <Undo2 /> Unpublish
            </Button>
          )}
          {!isAdmin && form.status === 'in_review' && !isNew && (
            <Button size="sm" variant="ghost" onClick={() => void changeStatus('draft')} disabled={!!saving}>
              <Undo2 /> Back to draft
            </Button>
          )}
        </div>
      </div>

      {liveForStaff && (
        <div role="note" className="mb-5 flex items-start gap-2 rounded-2xl border border-highlight/30 bg-highlight-soft px-4 py-3 text-sm text-highlight-soft-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>This question is live. Saving sends it back to an admin for review; learners will not see it until it is approved.</span>
        </div>
      )}

      {lastReturn && (
        <div role="note" className="mb-5 flex items-start gap-2 rounded-2xl border border-highlight/30 bg-highlight-soft px-4 py-3 text-sm text-highlight-soft-foreground">
          <MessageSquareWarning className="mt-0.5 size-4 shrink-0" />
          <span>
            <b>Sent back by {lastReturn.changedBy || 'an admin'}</b> ({fmtDate(lastReturn.changedAt)}){changeNote(lastReturn) ? ': ' : '.'}
            {changeNote(lastReturn) && <span className="whitespace-pre-wrap">{changeNote(lastReturn)}</span>}
            {!isAdmin && <span className="mt-1 block text-xs opacity-90">Fix it, then submit it for review again.</span>}
          </span>
        </div>
      )}

      <div className={cn('grid gap-5', showPreview && 'xl:grid-cols-[minmax(0,1fr)_400px]')}>
        <div className="min-w-0 space-y-5">
          {/* Question */}
          <Panel
            title="Question"
            actions={
              <LangTabs
                value={lang}
                onChange={setLang}
                filled={(l) => !!form.text[l]?.trim()}
              />
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">Type</span>
                <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
                  {(['SINGLE_CHOICE', 'TRUE_FALSE'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      aria-pressed={form.type === t}
                      className={cn('h-7 rounded-md px-3 text-xs font-semibold', form.type === t ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                    >
                      {t === 'SINGLE_CHOICE' ? 'Single choice' : 'True / false'}
                    </button>
                  ))}
                </div>
                {translations && !editingSource && (
                  <span className="ms-auto text-xs text-muted-foreground">
                    {trStatus(lang)?.exists ? (
                      <>
                        {lang}: <StatusPill status={trStatus(lang)?.isStale ? 'stale' : trStatus(lang)?.status} label={trStatus(lang)?.isStale ? 'stale' : trStatus(lang)?.status ?? ''} />
                      </>
                    ) : (
                      `${lang}: not translated yet`
                    )}
                  </span>
                )}
              </div>
              <Field label={editingSource ? 'Question text (Amharic)' : `Question text (${lang})`} required={editingSource} error={editingSource ? fieldErrors('text')[0] : undefined}>
                {!editingSource && <p className="mb-1 rounded-lg bg-muted/60 px-3 py-2 text-sm">{form.text.am || <span className="text-subtle-foreground">No Amharic text yet</span>}</p>}
                <ATextarea
                  ref={textRef}
                  autoFocus={isNew}
                  rows={3}
                  value={form.text[lang] ?? ''}
                  onChange={(e) => update({ text: { ...form.text, [lang]: e.target.value } })}
                  placeholder={editingSource ? 'ይህ ምልክት ምን ያመለክታል?' : 'Translation (leave empty to remove)'}
                  aria-invalid={editingSource && fieldErrors('text').length > 0}
                  className="text-base"
                />
              </Field>
              <Field label="Question image" error={fieldErrors('media')[0]} hint="Optional. Signs: choose from signs/<section>/.">
                <MediaField value={form.media} url={form.mediaUrl} prefix={firstSection ? `signs/${firstSection}/` : mediaPrefix} onChange={(key, url) => update({ media: key, mediaUrl: url ?? null })} />
              </Field>
            </div>
          </Panel>

          {/* Options */}
          <Panel
            title={`Answer options (${form.options.length}${form.type === 'TRUE_FALSE' ? '' : ` of max ${max}`})`}
            description="Pick the single correct answer with the radio button."
            actions={
              form.type !== 'TRUE_FALSE' && (
                <Button size="sm" variant="outline" onClick={() => update({ options: [...form.options, blankOption()] })} disabled={form.options.length >= max}>
                  <Plus /> Add option
                </Button>
              )
            }
          >
            <div className="space-y-2" role="radiogroup" aria-label="Correct option">
              {form.options.map((o, i) => (
                <OptionRow
                  key={o.key}
                  index={i}
                  option={o}
                  lang={lang}
                  count={form.options.length}
                  trueFalse={form.type === 'TRUE_FALSE'}
                  errors={fieldErrors(`option:${i}`)}
                  mediaPrefix={mediaPrefix}
                  onText={(v) => updateOption(i, { text: { ...o.text, [lang]: v } })}
                  onCorrect={() => setCorrect(i)}
                  onMedia={(key, url) => updateOption(i, { media: key, mediaUrl: url ?? null })}
                  onMove={(d) => moveOption(i, d)}
                  onRemove={() => removeOption(i)}
                  canRemove={form.type !== 'TRUE_FALSE' && form.options.length > 2}
                />
              ))}
            </div>
            {fieldErrors('options').map((m) => (
              <p key={m} className="mt-2 flex items-center gap-1.5 text-xs font-medium text-destructive"><AlertTriangle className="size-3.5" />{m}</p>
            ))}
            <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3">
              <Toggle
                checked={form.type !== 'TRUE_FALSE' && form.shuffleOptions}
                disabled={form.type === 'TRUE_FALSE'}
                onChange={(v) => {
                  setShuffleTouched(true);
                  update({ shuffleOptions: v });
                }}
                label={<span className="inline-flex items-center gap-1.5"><Shuffle className="size-3.5" /> Shuffle options for learners</span>}
                hint={
                  form.type === 'TRUE_FALSE'
                    ? 'True/false questions are never shuffled.'
                    : 'Turn off when an option refers to others by letter or position: “ሀ ና ለ”, “ሁሉም መልስ ናቸው”, “መልስ የለም”.'
                }
              />
              {refs && form.shuffleOptions && form.type !== 'TRUE_FALSE' && (
                <div className="mt-2 flex items-center gap-2 rounded-lg bg-highlight-soft px-3 py-2 text-xs text-highlight-soft-foreground">
                  <AlertTriangle className="size-4 shrink-0" />
                  An option refers to other options, so shuffling would break it.
                  <Button size="sm" variant="outline" className="ms-auto h-7" onClick={() => { setShuffleTouched(true); update({ shuffleOptions: false }); }}>
                    Turn off
                  </Button>
                </div>
              )}
            </div>
          </Panel>

          {/* Explanation */}
          <Panel
            title={`Explanation${editingSource ? '' : ` (${lang})`}`}
            description={form.status === 'published' || publishIssues.some((x) => x.target === 'explanation') ? 'Required to publish. Shown after the learner answers.' : 'Shown after the learner answers.'}
          >
            {!editingSource && form.explanation.am && (
              <details className="mb-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
                <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">Amharic explanation</summary>
                <p className="mt-1 whitespace-pre-wrap">{form.explanation.am}</p>
              </details>
            )}
            <MarkdownEditor
              key={lang}
              value={form.explanation[lang] ?? ''}
              onChange={(v) => update({ explanation: { ...form.explanation, [lang]: v } })}
              minHeight={140}
              previewSize="sm"
              mediaPrefix={mediaPrefix}
              placeholder="Why is this the answer? Keep it short; refer to the book section."
              onCheck={(c) => setExplErrors(c?.errors ?? [])}
            />
            {fieldErrors('explanation')
              .filter((m) => !explErrors.includes(m))
              .map((m) => (
                <p key={m} className="mt-2 flex items-center gap-1.5 text-xs font-medium text-destructive"><AlertTriangle className="size-3.5" />{m}</p>
              ))}
          </Panel>

          {/* Classification */}
          <Panel title="Topic, book sections and details">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Topic" required error={fieldErrors('topic')[0]}>
                <ASelect value={form.topicId ?? ''} onChange={(e) => update({ topicId: e.target.value ? Number(e.target.value) : undefined })} aria-invalid={fieldErrors('topic').length > 0}>
                  <option value="">Choose a topic…</option>
                  {flatTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.depth ? '   — ' : ''}
                      {t.depth ? t.name?.am || t.code : t.label}
                      {t.active === false ? ' (inactive)' : ''}
                    </option>
                  ))}
                </ASelect>
              </Field>
              <Field label="Difficulty">
                <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
                  {[1, 2, 3].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => update({ difficulty: d })}
                      aria-pressed={form.difficulty === d}
                      className={cn('h-8 rounded-md px-4 text-xs font-semibold', form.difficulty === d ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                    >
                      {d === 1 ? 'Easy' : d === 2 ? 'Medium' : 'Hard'}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Book sections" required className="md:col-span-2" error={fieldErrors('sections')[0]} hint="The first section is the primary one (it names the question code).">
                <SectionPicker value={form.sectionIds} onChange={(ids) => update({ sectionIds: ids })} />
              </Field>
              <Field label="Code" hint={isNew ? 'Optional. Generated as q-<section>-xxxxxx when empty.' : 'Stable identifier used by imports.'} error={fieldErrors('code')[0]}>
                <AInput value={form.code} onChange={(e) => update({ code: e.target.value })} placeholder="q-1.1.1-013" className="font-mono" />
              </Field>
              <Field label="Source reference" hint="Where in the book this comes from (e.g. book:1.1.1 sign 12).">
                <AInput value={form.sourceRef} onChange={(e) => update({ sourceRef: e.target.value })} placeholder="book:1.1.1" />
              </Field>
            </div>
          </Panel>
        </div>

        {/* Right column: checks + preview */}
        <aside className="min-w-0 space-y-4 xl:sticky xl:top-4 xl:self-start">
          <Panel
            title={all.length ? `${all.length} problem${all.length > 1 ? 's' : ''}` : publishIssues.length ? 'Ready to save' : 'Ready to publish'}
            actions={
              <button type="button" onClick={() => setShowPreview((v) => !v)} className="hidden items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground xl:inline-flex">
                {showPreview ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />} {showPreview ? 'Hide preview' : 'Show preview'}
              </button>
            }
            bodyClassName="py-3"
          >
            {all.length === 0 ? (
              <p className="flex items-start gap-2 text-sm text-success">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                {publishIssues.length ? `Valid as ${STATUS_LABEL[form.status].toLowerCase()}. To publish: ${publishIssues[0].message.toLowerCase()}.` : 'All server rules pass.'}
              </p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {all.map((x, i) => (
                  <li key={i} className="flex items-start gap-2 text-destructive">
                    <CircleDot className="mt-1 size-3 shrink-0" />
                    {x.message}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {showPreview && (
            <Panel title="Preview">
              <QuestionPreview form={form} sections={linkedSections} />
            </Panel>
          )}
          {!isNew && history && (
            <Panel title="History" bodyClassName="py-3">
              {history.length === 0 ? (
                <p className="text-xs text-subtle-foreground">No changes recorded yet.</p>
              ) : (
                <ol className="space-y-2.5">
                  {history.map((h) => (
                    <li key={h.id} className="text-xs">
                      <p className="flex flex-wrap items-baseline justify-between gap-x-2">
                        <span className="font-semibold">{actionLabel(h.action)}</span>
                        <span className="text-subtle-foreground">{fmtDate(h.changedAt)}</span>
                      </p>
                      <p className="text-muted-foreground">
                        {h.changedBy || '—'}
                        {h.changedByRole ? ` · ${roleLabel(h.changedByRole)}` : ''}
                      </p>
                      {h.summary && <p className="mt-0.5 whitespace-pre-wrap break-words text-muted-foreground">{h.summary}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={sendBackOpen}
        onOpenChange={setSendBackOpen}
        title={`Send ${form.code || 'this question'} back to draft?`}
        description="The writer sees your note at the top of this editor. The question stays hidden from learners."
        confirmLabel={dirty ? 'Save & send back' : 'Send back'}
        onConfirm={() => changeStatus('draft', sendBackNote)}
      >
        <Field label="Note for the writer (optional)">
          <ATextarea autoFocus rows={3} value={sendBackNote} onChange={(e) => setSendBackNote(e.target.value)} placeholder="What should be fixed?" maxLength={800} />
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmDeactivate}
        onOpenChange={setConfirmDeactivate}
        title="Deactivate this question?"
        description="Learners and new mock tests stop using it. History is kept and you can reactivate it."
        confirmLabel="Deactivate"
        destructive
        onConfirm={() => setActive(false)}
      />
    </div>
  );
}

function OptionRow({
  index,
  option,
  lang,
  count,
  trueFalse,
  errors,
  mediaPrefix,
  onText,
  onCorrect,
  onMedia,
  onMove,
  onRemove,
  canRemove,
}: {
  index: number;
  option: QuestionForm['options'][number];
  lang: string;
  count: number;
  trueFalse: boolean;
  errors: string[];
  mediaPrefix: string;
  onText: (v: string) => void;
  onCorrect: () => void;
  onMedia: (key: string | null, url?: string | null) => void;
  onMove: (d: -1 | 1) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const [pick, setPick] = React.useState(false);
  const letter = ANSWER_LETTERS[index] ?? String(index + 1);
  return (
    <div
      className={cn(
        'rounded-xl border p-2.5 transition-colors',
        option.correct ? 'border-success/60 bg-success-soft/40' : 'border-border bg-card',
        errors.length > 0 && 'border-destructive/50',
      )}
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          role="radio"
          aria-checked={option.correct}
          aria-label={`Mark option ${letter} correct`}
          onClick={onCorrect}
          title={`Correct answer (Alt+${index + 1})`}
          className={cn(
            'mt-1 flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            option.correct ? 'border-success bg-success text-success-foreground' : 'border-input bg-background text-foreground hover:border-success/60',
          )}
        >
          {option.correct ? <CheckCircle2 className="size-5" /> : letter}
        </button>
        <div className="min-w-0 flex-1 space-y-1">
          {lang !== 'am' && <p className="truncate text-xs text-muted-foreground">{letter}. {option.text.am || '—'}</p>}
          <AInput
            value={option.text[lang] ?? ''}
            onChange={(e) => onText(e.target.value)}
            placeholder={lang === 'am' ? `Option ${letter}` : `Translation (${lang})`}
            readOnly={trueFalse && lang === 'am'}
            aria-invalid={errors.length > 0}
            className="h-10 text-[15px]"
          />
          {errors.map((m) => (
            <p key={m} className="text-xs font-medium text-destructive">{m}</p>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button type="button" onClick={() => setPick(true)} title="Option image" className="rounded-lg p-1 hover:bg-accent">
            {option.media ? <MediaThumb url={option.mediaUrl} className="size-8" /> : <ImageIcon className="size-4 text-muted-foreground" />}
          </button>
          {option.media && (
            <button type="button" onClick={() => onMedia(null, null)} title="Remove image" className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="size-3.5" />
            </button>
          )}
          {!trueFalse && (
            <>
              <button type="button" onClick={() => onMove(-1)} disabled={index === 0} title="Move up" className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30">
                <ArrowUp className="size-4" />
              </button>
              <button type="button" onClick={() => onMove(1)} disabled={index === count - 1} title="Move down" className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30">
                <ArrowDown className="size-4" />
              </button>
            </>
          )}
          {canRemove && (
            <button type="button" onClick={onRemove} title="Remove option" className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive-soft hover:text-destructive">
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      </div>
      <MediaPickerDialog open={pick} onOpenChange={setPick} prefix={mediaPrefix} onPick={(m) => onMedia(m.key, m.url)} />
    </div>
  );
}

