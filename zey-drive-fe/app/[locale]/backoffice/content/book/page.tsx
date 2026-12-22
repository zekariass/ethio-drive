'use client';

import { Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { BookOpen, Plus } from 'lucide-react';
import { useRouter } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import { useBookTree } from '@/lib/admin/ref-data';
import { useStaffRole } from '@/lib/admin/staff';
import type { BookAdmin, SectionAdmin } from '@/lib/admin/types';
import { ConfirmDialog, Empty, ErrorBox, LoadingBlock } from '@/components/backoffice/kit';
import { BookTree, type Selection } from '@/components/backoffice/editors/book-tree';
import { SectionEditor } from '@/components/backoffice/editors/section-editor';
import { ChapterEditor, NewChapterDialog, NewSectionDialog } from '@/components/backoffice/editors/chapter-editor';

function findBookOfSection(books: BookAdmin[], id: number): BookAdmin | undefined {
  const has = (nodes: SectionAdmin[] | undefined): boolean => !!nodes?.some((n) => n.id === id || has(n.children));
  return books.find((b) => has(b.sections));
}

function BookWorkspace() {
  const router = useRouter();
  const params = useSearchParams();
  const { books, sections, loading, error, reload } = useBookTree();
  // Content staff edit existing sections only; creating chapters and sections is admin work.
  const { isAdmin } = useStaffRole();
  const dirtyRef = useRef(false);
  const [pending, setPending] = useState<Selection | undefined>(undefined);
  const [chapterOpen, setChapterOpen] = useState(false);
  const [sectionDialog, setSectionDialog] = useState<{ open: boolean; bookId?: number; number?: string }>({ open: false });

  const sectionParam = Number(params.get('section')) || null;
  const bookParam = Number(params.get('book')) || null;
  const firstBookId = books[0]?.id;
  const selection: Selection = useMemo(
    () =>
      sectionParam
        ? { kind: 'section', id: sectionParam }
        : bookParam
          ? { kind: 'book', id: bookParam }
          : firstBookId
            ? { kind: 'book', id: firstBookId }
            : null,
    [sectionParam, bookParam, firstBookId],
  );

  const go = useCallback(
    (s: Selection) => {
      if (!s) return;
      router.replace(`/backoffice/content/book?${s.kind === 'section' ? 'section' : 'book'}=${s.id}`);
    },
    [router],
  );
  const select = (s: Selection) => {
    if (!s || (selection && s.kind === selection.kind && s.id === selection.id)) return;
    if (dirtyRef.current) setPending(s);
    else go(s);
  };
  const onDirtyChange = useCallback((d: boolean) => {
    dirtyRef.current = d;
  }, []);

  const currentBook = useMemo(() => {
    if (!selection) return undefined;
    return selection.kind === 'book' ? books.find((b) => b.id === selection.id) : findBookOfSection(books, selection.id);
  }, [books, selection]);

  const sectionDefaults = useMemo(() => ({ bookId: sectionDialog.bookId, number: sectionDialog.number }), [sectionDialog.bookId, sectionDialog.number]);

  if (error && books.length === 0) return <ErrorBox error={error} onRetry={reload} />;
  if (loading) return <LoadingBlock rows={12} />;
  if (books.length === 0) {
    return (
      <>
        <Empty
          icon={BookOpen}
          title="No chapters yet"
          description={isAdmin ? 'Import the content folder (Content → Import) or create the first chapter.' : 'An admin adds the chapters first.'}
          action={isAdmin ? <Button onClick={() => setChapterOpen(true)}><Plus /> New chapter</Button> : undefined}
        />
        {isAdmin && <NewChapterDialog open={chapterOpen} onOpenChange={setChapterOpen} books={books} onCreated={(b) => go({ kind: 'book', id: b.id })} />}
      </>
    );
  }

  return (
    <div className="-mx-4 -my-6 grid min-h-[calc(100dvh-3.5rem)] sm:-mx-8 sm:-my-8 md:min-h-dvh lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="border-b border-border bg-card lg:sticky lg:top-0 lg:h-dvh lg:border-b-0 lg:border-e">
        <div className="flex h-full max-h-[50vh] flex-col lg:max-h-none">
          <div className="border-b border-border px-4 py-3">
            <h1 className="text-lg font-bold">Book</h1>
            <p className="text-xs text-muted-foreground">{books.length} chapters · {sections.length} sections</p>
          </div>
          <div className="min-h-0 flex-1">
            <BookTree
              books={books}
              selection={selection}
              onSelect={select}
              onNewChapter={() => setChapterOpen(true)}
              onNewSection={(bookId) => setSectionDialog({ open: true, bookId: bookId ?? currentBook?.id })}
              canCreate={isAdmin}
            />
          </div>
        </div>
      </aside>

      <section className="min-w-0 px-4 py-6 sm:px-8">
        {selection?.kind === 'section' ? (
          <SectionEditor
            id={selection.id}
            book={currentBook}
            onDirtyChange={onDirtyChange}
            onAddSubsection={(number, bookId) => setSectionDialog({ open: true, bookId, number })}
          />
        ) : selection?.kind === 'book' && currentBook ? (
          <ChapterEditor
            key={currentBook.id}
            book={currentBook}
            onDirtyChange={onDirtyChange}
            onNewSection={(bookId) => setSectionDialog({ open: true, bookId })}
            onOpenSection={(id) => select({ kind: 'section', id })}
          />
        ) : (
          <Empty icon={BookOpen} title="Nothing selected" description="Pick a chapter or section on the left." />
        )}
      </section>

      <ConfirmDialog
        open={pending !== undefined}
        onOpenChange={(v) => !v && setPending(undefined)}
        title="Discard unsaved changes?"
        description="You have edits that are not saved. Save with Ctrl+S, or discard them and continue."
        confirmLabel="Discard and continue"
        destructive
        onConfirm={() => {
          dirtyRef.current = false;
          if (pending) go(pending);
          setPending(undefined);
        }}
      />
      {isAdmin && (
        <>
          <NewChapterDialog open={chapterOpen} onOpenChange={setChapterOpen} books={books} onCreated={(b) => select({ kind: 'book', id: b.id })} />
          <NewSectionDialog
            open={sectionDialog.open}
            onOpenChange={(v) => setSectionDialog((s) => ({ ...s, open: v }))}
            books={books}
            sections={sections}
            defaults={sectionDefaults}
            onCreated={(s) => select({ kind: 'section', id: s.id })}
          />
        </>
      )}
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense fallback={<LoadingBlock rows={12} />}>
      <BookWorkspace />
    </Suspense>
  );
}
