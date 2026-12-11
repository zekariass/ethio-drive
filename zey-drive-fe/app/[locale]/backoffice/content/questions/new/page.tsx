'use client';

import { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { QuestionEditor } from '@/components/backoffice/editors/question-editor';
import { LoadingBlock } from '@/components/backoffice/kit';
import { emptyQuestion } from '@/lib/admin/editors';
import { useTopics } from '@/lib/admin/ref-data';
import type { TopicAdmin } from '@/lib/admin/types';

/** Topic that covers a section: prefer a level-2 topic, then a level-1 one. */
function topicForSection(tree: TopicAdmin[], sectionId: number): number | undefined {
  for (const t of tree) for (const c of t.children ?? []) if (c.active !== false && c.sectionIds?.includes(sectionId)) return c.id;
  for (const t of tree) if (t.active !== false && t.sectionIds?.includes(sectionId)) return t.id;
  return undefined;
}

function NewQuestion() {
  const params = useSearchParams();
  const { topics, loading } = useTopics();
  const sectionId = Number(params.get('sectionId')) || undefined;
  const topicParam = Number(params.get('topicId')) || undefined;
  const type = params.get('type') === 'TRUE_FALSE' ? 'TRUE_FALSE' : undefined;

  const initial = useMemo(
    () =>
      emptyQuestion({
        sectionIds: sectionId ? [sectionId] : [],
        topicId: topicParam ?? (sectionId ? topicForSection(topics, sectionId) : undefined),
        type,
      }),
    [sectionId, topicParam, type, topics],
  );

  if (loading) return <LoadingBlock rows={8} />;
  return <QuestionEditor key={params.toString()} initial={initial} />;
}

export default function NewQuestionPage() {
  return (
    <Suspense fallback={<LoadingBlock rows={8} />}>
      <NewQuestion />
    </Suspense>
  );
}
