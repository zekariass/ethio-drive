'use client';

import { use } from 'react';
import { FileQuestion } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import { QuestionEditor } from '@/components/backoffice/editors/question-editor';
import { Empty, ErrorBox, LoadingBlock, useLoad } from '@/components/backoffice/kit';
import { adminApi } from '@/lib/admin/api';
import { formFromQuestion } from '@/lib/admin/editors';

export default function EditQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qid = Number(id);
  const { data, error, loading, reload } = useLoad(() => adminApi.question(qid), [qid]);

  if (!Number.isFinite(qid)) {
    return <Empty title="Question not found" icon={FileQuestion} action={<Button asChild variant="outline"><Link href="/backoffice/content/questions">Back to questions</Link></Button>} />;
  }
  if (error && !data) {
    const notFound = (error as { response?: { status?: number } })?.response?.status === 404;
    return notFound ? (
      <Empty title="Question not found" description={`There is no question with id ${qid}.`} icon={FileQuestion} action={<Button asChild variant="outline"><Link href="/backoffice/content/questions">Back to questions</Link></Button>} />
    ) : (
      <ErrorBox error={error} onRetry={reload} />
    );
  }
  if (loading && !data) return <LoadingBlock rows={10} />;
  if (!data) return null;
  return <QuestionEditor key={`${data.id}`} initial={formFromQuestion(data)} />;
}
