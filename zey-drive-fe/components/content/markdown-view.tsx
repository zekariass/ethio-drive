'use client';

import { Fragment, useMemo } from 'react';
import { Info, StickyNote } from 'lucide-react';
import { cn } from '@/lib/utils';
import { parseMarkdown, firstParagraph, type Block, type Inline } from '@/lib/content/markdown';
import { resolveMedia, useMediaBaseUrl } from '@/lib/content/media';

interface MarkdownViewProps {
  /** Source in the restricted dialect (CONTRACT §2.1). */
  source: string | null | undefined;
  /** Override the media base URL (e.g. `SectionView.mediaBaseUrl`). */
  mediaBaseUrl?: string | null;
  /** Render only the first paragraph (the teaser for locked sections). */
  teaser?: boolean;
  /** Compact typography for explanations and previews. */
  size?: 'sm' | 'md';
  className?: string;
  /** Called when an image is clicked (e.g. to open a lightbox). */
  onImageClick?: (src: string, alt: string) => void;
}

/**
 * Renders the restricted Markdown dialect: ##–#### headings, paragraphs, **bold**, *italic*, lists,
 * GFM tables with <br> in cells, `![alt](media:key)` images, `>` notes (a leading **Label:** makes a callout)
 * and `---` dividers. The parser is shared with the mobile app (lib/content/markdown.ts).
 */
export function MarkdownView({ source, mediaBaseUrl, teaser, size = 'md', className, onImageClick }: MarkdownViewProps) {
  const fallbackBase = useMediaBaseUrl();
  const base = mediaBaseUrl ? (mediaBaseUrl.endsWith('/') ? mediaBaseUrl : `${mediaBaseUrl}/`) : fallbackBase;
  const blocks = useMemo(() => (teaser ? firstParagraph(source ?? '') : parseMarkdown(source ?? '')), [source, teaser]);

  return (
    <div
      className={cn(
        'zd-markdown space-y-4 break-words text-foreground',
        size === 'sm' ? 'text-sm leading-[1.7]' : 'text-base leading-[1.75]',
        className,
      )}
    >
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} base={base} onImageClick={onImageClick} />
      ))}
    </div>
  );
}

function InlinesView({ inlines, base, onImageClick }: { inlines: Inline[]; base: string; onImageClick?: (s: string, a: string) => void }) {
  return (
    <>
      {inlines.map((x, i) => {
        if (x.type === 'br') return <br key={i} />;
        if (x.type === 'image') {
          const src = resolveMedia(x.src, base);
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={src}
              alt={x.alt}
              loading="lazy"
              onClick={onImageClick ? () => onImageClick(src, x.alt) : undefined}
              className={cn('inline-block max-h-24 max-w-[8rem] rounded-md align-middle', onImageClick && 'cursor-zoom-in')}
            />
          );
        }
        let node: React.ReactNode = x.text;
        if (x.italic) node = <em>{node}</em>;
        if (x.bold) node = <strong className="font-bold">{node}</strong>;
        return <Fragment key={i}>{node}</Fragment>;
      })}
    </>
  );
}

function BlockView({ block, base, onImageClick }: { block: Block; base: string; onImageClick?: (s: string, a: string) => void }) {
  switch (block.type) {
    case 'heading': {
      const cls =
        block.level === 2 ? 'text-[22px] font-bold leading-snug pt-2' : block.level === 3 ? 'text-lg font-bold leading-snug pt-1' : 'text-base font-bold';
      const Tag = (`h${block.level}`) as 'h2' | 'h3' | 'h4';
      return (
        <Tag className={cls}>
          <InlinesView inlines={block.inlines} base={base} onImageClick={onImageClick} />
        </Tag>
      );
    }
    case 'paragraph':
      return (
        <p>
          <InlinesView inlines={block.inlines} base={base} onImageClick={onImageClick} />
        </p>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag start={block.ordered ? block.start : undefined} className={cn('space-y-1.5 ps-6', block.ordered ? 'list-decimal' : 'list-disc', 'marker:text-primary')}>
          {block.items.map((it, i) => (
            <li key={i} className="ps-1">
              <InlinesView inlines={it} base={base} onImageClick={onImageClick} />
            </li>
          ))}
        </Tag>
      );
    }
    case 'table':
      return (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-muted/60">
              <tr>
                {block.header.map((c, i) => (
                  <th key={i} style={{ textAlign: block.align[i] ?? 'left' }} className="border-b border-border px-3 py-2 font-semibold">
                    <InlinesView inlines={c} base={base} onImageClick={onImageClick} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {block.rows.map((r, ri) => (
                <tr key={ri} className="align-top">
                  {r.map((c, ci) => (
                    <td key={ci} style={{ textAlign: block.align[ci] ?? 'left' }} className="px-3 py-2">
                      <InlinesView inlines={c} base={base} onImageClick={onImageClick} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'image': {
      const src = resolveMedia(block.src, base);
      return (
        <figure className="flex flex-col items-center gap-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={block.alt}
            loading="lazy"
            onClick={onImageClick ? () => onImageClick(src, block.alt) : undefined}
            className={cn('max-h-72 max-w-full rounded-xl border border-border bg-card object-contain p-2', onImageClick && 'cursor-zoom-in')}
          />
          {block.alt && <figcaption className="text-xs text-muted-foreground">{block.alt}</figcaption>}
        </figure>
      );
    }
    case 'note': {
      const callout = !!block.label;
      const Glyph = callout ? Info : StickyNote;
      return (
        <aside
          className={cn(
            'flex gap-3 rounded-2xl border p-4',
            callout ? 'border-primary/25 bg-primary-soft text-primary-soft-foreground' : 'border-border bg-muted/50',
          )}
        >
          <Glyph className={cn('mt-1 size-5 shrink-0', callout ? 'text-primary' : 'text-muted-foreground')} />
          <div className="min-w-0 flex-1 space-y-2">
            {block.label && <p className="font-bold text-primary">{block.label}</p>}
            {block.blocks.map((b, i) => (
              <BlockView key={i} block={b} base={base} onImageClick={onImageClick} />
            ))}
          </div>
        </aside>
      );
    }
    case 'divider':
      return <hr className="border-border" />;
  }
}
