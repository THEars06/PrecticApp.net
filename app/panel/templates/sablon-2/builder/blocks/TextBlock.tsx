'use client';

import { useLayoutEffect, useRef } from 'react';
import { TextBlock as TextBlockType } from '../types';
import { useTemplate2Store } from '../store';
import { getReadableBlockPadding } from '../blockStyle';
import { readTextContent, writeTextContent } from '../textRuns';
import BlockFrame from './BlockFrame';

const formats = [
  { command: 'bold', label: 'Kalın', glyph: 'K', className: 'font-bold' },
  { command: 'italic', label: 'İtalik', glyph: 'İ', className: 'italic' },
  { command: 'underline', label: 'Altı Çizili', glyph: 'A', className: 'underline' },
] as const;

export default function TextBlock({ block }: { block: TextBlockType }) {
  const editorRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef<Range | null>(null);
  const contentRef = useRef<TextBlockType['content']>(null);
  const updateBlock = useTemplate2Store((state) => state.updateBlock);

  useLayoutEffect(() => {
    if (!editorRef.current || contentRef.current === block.content) return;
    writeTextContent(editorRef.current, block.content);
    contentRef.current = block.content;
    selectionRef.current = null;
  }, [block.content]);

  const rememberSelection = () => {
    const selection = document.getSelection();
    if (!selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (editorRef.current?.contains(range.commonAncestorContainer)) selectionRef.current = range.cloneRange();
  };

  const saveContent = () => {
    if (!editorRef.current) return;
    const content = readTextContent(editorRef.current);
    if (content.html === contentRef.current?.html && JSON.stringify(content.runs) === JSON.stringify(contentRef.current?.runs)) return;
    contentRef.current = content;
    updateBlock(block.id, (current) => current.type === 'text' ? { ...current, content } : current);
  };

  const applyFormat = (command: (typeof formats)[number]['command']) => {
    const editor = editorRef.current;
    if (!editor) return;
    rememberSelection();
    const range = selectionRef.current;
    editor.focus();
    if (range && editor.contains(range.commonAncestorContainer)) {
      const selection = document.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    document.execCommand(command);
    rememberSelection();
    saveContent();
  };

  return (
    <BlockFrame id={block.id} label="Metin" backgroundColor={block.style.blockBg}>
      <div style={{ padding: getReadableBlockPadding(block) ?? '12px 24px' }}>
        <div role="group" aria-label="Metin biçimlendirme" className="mb-1 flex flex-wrap gap-1">
          {formats.map((format) => (
            <button
              key={format.command}
              type="button"
              aria-label={format.label}
              title={format.label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => applyFormat(format.command)}
              className={`h-8 min-w-8 rounded border border-gray-200 bg-white px-2 text-sm text-gray-700 hover:bg-gray-100 ${format.className}`}
            >
              {format.glyph}
            </button>
          ))}
        </div>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-label="Metin içeriği"
          aria-multiline="true"
          onSelect={rememberSelection}
          onInput={(event) => {
            if (!(event.nativeEvent as InputEvent).isComposing) saveContent();
          }}
          onCompositionEnd={saveContent}
          onBlur={() => {
            rememberSelection();
            saveContent();
          }}
          onPaste={(event) => {
            event.preventDefault();
            const text = event.clipboardData.getData('text/plain');
            if (text) document.execCommand('insertText', false, text);
            saveContent();
          }}
          onDrop={(event) => event.preventDefault()}
          style={{
            color: block.style.color,
            fontSize: block.style.fontSize,
            lineHeight: block.style.lineHeight,
            textAlign: block.style.align,
          }}
          className="min-h-6 whitespace-pre-wrap break-words outline-none"
        />
      </div>
    </BlockFrame>
  );
}
