"use client";

import { useEffect, useRef, useId } from 'react';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';

interface QuillEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

// Strip only unwanted inline color/background styles that Quill injects
function sanitizeQuillHtml(html: string): string {
  return html
    .replace(/\s*style="[^"]*?"/g, (match) => {
      const stripped = match
        .replace(/color:\s*[^;"]+;?/gi, '')
        .replace(/background-color:\s*[^;"]+;?/gi, '')
        .replace(/style="\s*;?\s*"/i, '');
      return stripped;
    });
}

export function QuillEditor({ value, onChange, placeholder, className }: QuillEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const quillRef = useRef<Quill | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  const scopeId = useId().replace(/:/g, '');

  // Keep onChange ref fresh so the Quill handler never goes stale
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!editorRef.current) return;

    let mounted = true;

    const initEditor = async () => {
      // Load quill-resize-module (Quill 2 compatible) + its CSS
      let hasResize = false;
      try {
        const [mod] = await Promise.all([
          import('quill-resize-module'),
          import('quill-resize-module/dist/resize.css'),
        ]);
        const QuillResize = mod.default || mod;
        Quill.register('modules/resize', QuillResize, true);
        hasResize = true;
      } catch (e) {
        console.warn('quill-resize-module failed to load:', e);
      }

      if (!mounted || !editorRef.current) return;

      const modules: Record<string, unknown> = {
        toolbar: [
          [{ font: [] }, { size: ['small', false, 'large', 'huge'] }],
          [{ header: [1, 2, 3, 4, 5, 6, false] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ script: 'sub' }, { script: 'super' }],
          [{ color: [] }, { background: [] }],
          [{ list: 'ordered' }, { list: 'bullet' }],
          [{ indent: '-1' }, { indent: '+1' }],
          [{ align: [] }],
          ['blockquote', 'code-block'],
          ['link', 'image', 'video'],
          ['clean'],
        ],
      };
      if (hasResize) {
        modules.resize = { locale: {} };
      }

      const quill = new Quill(editorRef.current, {
        theme: 'snow',
        placeholder: placeholder || 'Enter text...',
        modules,
      });

      // Set initial value — sanitize to remove any previously stored extra styles
      if (value) {
        quill.root.innerHTML = sanitizeQuillHtml(value);
      }

      // Listen for changes — use ref to always call latest onChange
      quill.on('text-change', () => {
        const raw = quill.root.innerHTML;
        if (raw === '<p><br></p>') { onChangeRef.current(''); return; }
        onChangeRef.current(sanitizeQuillHtml(raw));
      });

      quillRef.current = quill;
    };

    initEditor();

    // Cleanup on unmount
    return () => {
      mounted = false;
      quillRef.current = null;
    };
  }, []);

  return (
    <div ref={wrapperRef} className={`quill-wrap-${scopeId} ${className ?? ''}`}>
      <style>{`
        .quill-wrap-${scopeId} .ql-toolbar.ql-snow {
          background: hsl(var(--muted) / 0.6);
          border: 1px solid hsl(var(--input));
          border-radius: 0.75rem 0.75rem 0 0;
          border-bottom: none;
          padding: 8px 10px;
          display: flex;
          flex-wrap: wrap;
          gap: 2px;
          font-family: inherit;
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-formats {
          margin-right: 8px;
          display: inline-flex;
          align-items: center;
          gap: 1px;
        }
        .quill-wrap-${scopeId} .ql-toolbar button {
          width: 30px;
          height: 28px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 6px;
          transition: all 0.15s ease;
        }
        .quill-wrap-${scopeId} .ql-toolbar button:hover {
          background: hsl(var(--accent));
        }
        .quill-wrap-${scopeId} .ql-toolbar button.ql-active {
          background: hsl(var(--primary) / 0.12);
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-stroke {
          stroke: hsl(var(--muted-foreground));
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-fill {
          fill: hsl(var(--muted-foreground));
        }
        .quill-wrap-${scopeId} .ql-toolbar button:hover .ql-stroke,
        .quill-wrap-${scopeId} .ql-toolbar button.ql-active .ql-stroke {
          stroke: hsl(var(--primary));
        }
        .quill-wrap-${scopeId} .ql-toolbar button:hover .ql-fill,
        .quill-wrap-${scopeId} .ql-toolbar button.ql-active .ql-fill {
          fill: hsl(var(--primary));
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker {
          color: hsl(var(--muted-foreground));
          height: 28px;
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker-label {
          color: hsl(var(--muted-foreground));
          border: 1px solid hsl(var(--border));
          border-radius: 6px;
          padding: 2px 8px;
          transition: all 0.15s ease;
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker-label:hover {
          color: hsl(var(--foreground));
          border-color: hsl(var(--input));
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker-label .ql-stroke {
          stroke: hsl(var(--muted-foreground));
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker-options {
          background: hsl(var(--popover));
          border: 1px solid hsl(var(--border));
          border-radius: 0.5rem;
          box-shadow: var(--elevation-2);
          padding: 4px;
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker-options .ql-picker-item {
          color: hsl(var(--popover-foreground));
          border-radius: 4px;
          padding: 4px 8px;
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker-options .ql-picker-item:hover {
          color: hsl(var(--primary));
          background: hsl(var(--accent));
        }
        .quill-wrap-${scopeId} .ql-container.ql-snow {
          background: hsl(var(--background));
          border: 1px solid hsl(var(--input));
          border-top: 1px solid hsl(var(--border));
          border-radius: 0 0 0.75rem 0.75rem;
          font-family: inherit;
        }
        .quill-wrap-${scopeId}:focus-within .ql-container.ql-snow {
          border-color: hsl(var(--ring));
        }
        .quill-wrap-${scopeId} .ql-editor {
          color: hsl(var(--foreground));
          font-size: 0.875rem;
          line-height: 1.7;
          min-height: 180px;
          padding: 16px 18px;
        }
        .quill-wrap-${scopeId} .ql-editor.ql-blank::before {
          color: hsl(var(--subtle-foreground));
          font-style: normal;
        }
        .quill-wrap-${scopeId} .ql-editor h1,
        .quill-wrap-${scopeId} .ql-editor h2,
        .quill-wrap-${scopeId} .ql-editor h3 {
          color: hsl(var(--foreground));
          font-weight: 700;
        }
        .quill-wrap-${scopeId} .ql-editor a {
          color: hsl(var(--primary));
        }
        .quill-wrap-${scopeId} .ql-editor ol,
        .quill-wrap-${scopeId} .ql-editor ul {
          padding-left: 1.5em;
        }
        .quill-wrap-${scopeId} .ql-editor li {
          padding-left: 0.5em;
        }
        .quill-wrap-${scopeId} .ql-editor li::before {
          text-align: left;
          width: 1.5em;
          margin-left: -1.5em;
          margin-right: 0;
          display: inline-block;
        }
        .quill-wrap-${scopeId} .ql-editor blockquote {
          border-left: 3px solid hsl(var(--primary) / 0.4);
          padding-left: 12px;
          color: hsl(var(--muted-foreground));
        }
        .quill-wrap-${scopeId} .ql-editor pre.ql-syntax {
          background: hsl(var(--muted));
          border: 1px solid hsl(var(--border));
          border-radius: 8px;
          color: hsl(var(--foreground));
          font-size: 0.8rem;
        }
        .quill-wrap-${scopeId} .ql-snow .ql-tooltip {
          background: hsl(var(--popover));
          border: 1px solid hsl(var(--border));
          border-radius: 8px;
          color: hsl(var(--popover-foreground));
          box-shadow: var(--elevation-2);
        }
        .quill-wrap-${scopeId} .ql-snow .ql-tooltip input[type="text"] {
          background: hsl(var(--background));
          border: 1px solid hsl(var(--input));
          border-radius: 6px;
          color: hsl(var(--foreground));
        }
        .quill-wrap-${scopeId} .ql-snow .ql-tooltip a.ql-action::after,
        .quill-wrap-${scopeId} .ql-snow .ql-tooltip a.ql-remove::before {
          color: hsl(var(--primary));
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker.ql-font .ql-picker-label,
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker.ql-size .ql-picker-label,
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker.ql-header .ql-picker-label {
          color: hsl(var(--muted-foreground));
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker.ql-font .ql-picker-label::before {
          content: 'Font';
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker.ql-size .ql-picker-label::before {
          content: 'Size';
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker.ql-font .ql-picker-item,
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker.ql-size .ql-picker-item {
          color: hsl(var(--popover-foreground));
        }
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker.ql-font .ql-picker-item:hover,
        .quill-wrap-${scopeId} .ql-toolbar .ql-picker.ql-size .ql-picker-item:hover {
          color: hsl(var(--primary));
        }
        .quill-wrap-${scopeId} .ql-editor .ql-video {
          width: 100%;
          min-height: 200px;
          border: 1px solid hsl(var(--border));
          border-radius: 8px;
        }
        .quill-wrap-${scopeId} .ql-editor img {
          cursor: pointer;
        }
        .quill-wrap-${scopeId} .image-resizer {
          border: 1px dashed hsl(var(--primary));
        }
        .quill-wrap-${scopeId} .image-resizer > span {
          background: hsl(var(--primary)) !important;
          border: none !important;
          width: 8px !important;
          height: 8px !important;
          border-radius: 50% !important;
        }
      `}</style>

      <div ref={editorRef} />
    </div>
  );
}
