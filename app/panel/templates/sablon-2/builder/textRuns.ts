import { TextBlock, TextRun } from './types';

type Marks = Omit<TextRun, 'text'>;

export function writeTextContent(editor: HTMLElement, { html, runs }: TextBlock['content']) {
  const formatted = Array.isArray(runs) && runs.every((run) => typeof run?.text === 'string')
    && runs.map((run) => run.text).join('') === html;
  const fragment = document.createDocumentFragment();

  for (const run of formatted ? runs : [{ text: html }]) {
    let node: Node = document.createTextNode(run.text);
    for (const [mark, tag] of [['bold', 'b'], ['italic', 'i'], ['underline', 'u']] as const) {
      if (run[mark] !== true) continue;
      const wrapper = document.createElement(tag);
      wrapper.append(node);
      node = wrapper;
    }
    fragment.append(node);
  }
  editor.replaceChildren(fragment);
}

export function readTextContent(editor: HTMLElement): TextBlock['content'] {
  const runs: TextRun[] = [];

  const append = (text: string, marks: Marks) => {
    if (!text) return;
    const last = runs[runs.length - 1];
    if (last && last.bold === marks.bold && last.italic === marks.italic && last.underline === marks.underline) {
      last.text += text;
      return;
    }
    runs.push({ text, ...marks });
  };

  const readChildren = (parent: HTMLElement, marks: Marks) => {
    let previousWasParagraph = false;
    parent.childNodes.forEach((node, index) => {
      if (node instanceof Text) {
        if (!node.data) return;
        if (previousWasParagraph) append('\n', {});
        append(node.data, marks);
        previousWasParagraph = false;
        return;
      }
      if (!(node instanceof HTMLElement)) return;
      const tag = node.tagName;
      if (tag === 'BR') {
        // Browsers add a trailing BR to keep the caret visible on an empty line.
        if (node.nextSibling) append('\n', marks);
        return;
      }

      const paragraph = tag === 'DIV' || tag === 'P';
      if (previousWasParagraph || (paragraph && index > 0)) append('\n', {});
      const weight = node.style.fontWeight;
      const fontStyle = node.style.fontStyle;
      const decoration = node.style.textDecorationLine;
      readChildren(node, {
        bold: (weight ? weight === 'bold' || Number(weight) >= 600 : tag === 'B' || tag === 'STRONG' || marks.bold) || undefined,
        italic: (fontStyle ? fontStyle === 'italic' : tag === 'I' || tag === 'EM' || marks.italic) || undefined,
        underline: (decoration ? decoration.includes('underline') : tag === 'U' || marks.underline) || undefined,
      });
      previousWasParagraph = paragraph;
    });
  };

  readChildren(editor, {});
  const html = runs.map((run) => run.text).join('');
  return runs.some((run) => run.bold || run.italic || run.underline) ? { html, runs } : { html };
}
