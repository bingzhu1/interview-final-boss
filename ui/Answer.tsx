import { Fragment, useMemo, type ReactNode } from 'react';
import hljs from 'highlight.js/lib/common';
import './code-block.css';

const languageAliases = new Map([
  ['python3', 'python'],
  ['c++', 'cpp'],
  ['c++17', 'cpp'],
  ['c#', 'csharp'],
]);

function codeLines(source: string, language: string): ReactNode[][] {
  if (!language || !hljs.getLanguage(language)) {
    return source.split(/\r?\n/).map(line => [line]);
  }

  const highlighted = document.createElement('template');
  highlighted.innerHTML = hljs.highlight(source, { language }).value;
  const lines: ReactNode[][] = [[]];

  // A single token can span multiple lines, such as a multiline string or comment.
  function append(node: Node, classes = '') {
    if (node instanceof HTMLSpanElement) {
      const scopes = `${classes} ${node.className}`.trim();
      node.childNodes.forEach(child => append(child, scopes));
    }
    if (node.nodeType !== Node.TEXT_NODE) return;

    const pieces = (node.nodeValue ?? '').split(/\r?\n/);
    pieces.forEach((piece, index) => {
      if (index > 0) lines.push([]);
      const line = lines[lines.length - 1];
      if (piece) line.push(classes ? <span key={line.length} className={classes}>{piece}</span> : piece);
    });
  }

  highlighted.content.childNodes.forEach(node => append(node));
  return lines;
}

function CodeBlock({ source, info, copy }: { source: string; info: string; copy: (text: string) => void }) {
  const tag = info.toLowerCase();
  const language = languageAliases.get(tag) ?? tag;
  const title = hljs.getLanguage(language)?.name || info || '代码';
  const lines = useMemo(() => codeLines(source, language), [source, language]);

  return <div className="code-block">
    <div className="code-heading">
      <span>{title}</span>
      <button type="button" disabled={!source} onClick={() => copy(source)}>复制代码</button>
    </div>
    <pre tabIndex={0} aria-label={`${title}代码块`} style={{ '--line-digits': String(lines.length).length } as React.CSSProperties}>
      <code>{lines.map((line, index) => <Fragment key={index}>
        <span className="code-line">
          <span className="code-line-number" aria-hidden="true">{index + 1}</span>
          <span className="code-line-text">{line}</span>
        </span>
        {index < lines.length - 1 && '\n'}
      </Fragment>)}</code>
    </pre>
  </div>;
}

export function Answer({ text, copy }: { text: string; copy: (text: string) => void }) {
  const rows: ReactNode[] = [];
  const openingFence = /^ {0,3}(`{3,}|~{3,})([^\r\n]*)\r?\n/gm;
  let end = 0;

  for (let open = openingFence.exec(text); open; open = openingFence.exec(text)) {
    if (open.index > end) rows.push(<div key={`t${end}`} className="prose">{text.slice(end, open.index)}</div>);

    const fence = open[1];
    const info = open[2].trim().split(/\s+/, 1)[0];
    const closingFence = new RegExp(`^ {0,3}${fence[0]}{${fence.length},}[ \\t]*(?:\\r?\\n|$)`, 'gm');
    const start = openingFence.lastIndex;
    closingFence.lastIndex = start;
    const close = closingFence.exec(text);
    const source = close ? text.slice(start, close.index).replace(/\r?\n$/, '') : text.slice(start);
    rows.push(<CodeBlock key={`c${open.index}`} source={source} info={info} copy={copy} />);

    end = close ? closingFence.lastIndex : text.length;
    openingFence.lastIndex = end;
  }

  if (end < text.length) rows.push(<div key="tail" className="prose">{text.slice(end)}</div>);
  return <>{rows}</>;
}
