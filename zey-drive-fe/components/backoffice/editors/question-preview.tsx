'use client';

import * as React from 'react';
import { CheckCircle2, RotateCcw, Shuffle, Smartphone, XCircle } from 'lucide-react';
import { QuestionBody } from '@/components/learning/question-body';
import { ExplanationCard } from '@/components/learning/explanation-card';
import type { AnswerState } from '@/components/learning/answer-option';
import type { LearnOption } from '@/lib/api/learn';
import { cn } from '@/lib/utils';
import { pick, type QuestionForm } from '@/lib/admin/editors';
import { LangTabs } from '@/components/backoffice/pickers';
import { resolveMedia, useMediaBaseUrl } from '@/lib/content/media';

/**
 * The question exactly as a learner sees it in practice (same QuestionBody + ExplanationCard components),
 * built from the unsaved form. Click an option to see the answer feedback.
 */
export function QuestionPreview({ form, sectionNumbers }: { form: QuestionForm; sectionNumbers: string[] }) {
  const [lang, setLang] = React.useState('am');
  const [chosen, setChosen] = React.useState<number | null>(null);
  const base = useMediaBaseUrl();

  const options: LearnOption[] = form.options.map((o, i) => ({
    id: o.id ?? -(i + 1),
    text: pick(o.text, lang),
    mediaUrl: o.mediaUrl ?? (o.media ? resolveMedia(o.media, base) : null),
    isCorrect: o.correct,
  }));
  const correctId = options.find((o) => o.isCorrect)?.id;
  const chosenOpt = options.find((o) => o.id === chosen);

  const stateOf = (o: LearnOption): AnswerState => {
    if (chosen === null) return 'idle';
    if (o.id === chosen) return o.isCorrect ? 'correct' : 'incorrect';
    if (o.id === correctId) return 'missed';
    return 'dimmed';
  };

  const mediaUrl = form.mediaUrl ?? (form.media ? resolveMedia(form.media, base) : null);
  const explanation = pick(form.explanation, lang);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Smartphone className="size-3.5" /> Learner view
        </span>
        <LangTabs value={lang} onChange={(l) => { setLang(l); setChosen(null); }} filled={(l) => !!form.text[l]?.trim()} />
      </div>
      <div className="rounded-2xl border border-border bg-background p-3 sm:p-4">
        <article className="rounded-2xl border border-border bg-card p-4 shadow-card">
          {form.text.am?.trim() || options.some((o) => o.text) ? (
            <QuestionBody
              text={pick(form.text, lang) || '…'}
              mediaUrl={mediaUrl}
              options={options}
              stateOf={stateOf}
              onSelect={(o) => setChosen(o.id)}
              disabled={chosen !== null}
              headingLevel="h3"
            />
          ) : (
            <p className="py-8 text-center text-sm text-subtle-foreground">Start typing the question to see the preview.</p>
          )}
          {chosen !== null && (
            <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
              <span className={cn('inline-flex items-center gap-1.5 text-sm font-bold', chosenOpt?.isCorrect ? 'text-success' : 'text-destructive')}>
                {chosenOpt?.isCorrect ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                {chosenOpt?.isCorrect ? 'Correct' : 'Incorrect'}
              </span>
              <button type="button" onClick={() => setChosen(null)} className="ms-auto inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
                <RotateCcw className="size-3.5" /> Try again
              </button>
            </div>
          )}
        </article>
        {chosen !== null && (
          <ExplanationCard className="mt-3" explanation={explanation || null} sectionNumbers={sectionNumbers} />
        )}
      </div>
      {form.shuffleOptions && form.type !== 'TRUE_FALSE' ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Shuffle className="size-3.5" /> Learners see the options in a random order; letters follow the shuffled order.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">Options keep this order for learners.</p>
      )}
    </div>
  );
}
