import React, { useEffect, useRef, useState } from 'react';

export type PreviewImage = { id: string; url: string };
export function ImagePreview({ images, selectedId, onSelect, onClose, children }: {
  images: PreviewImage[]; selectedId: string; onSelect: (id: string) => void;
  onClose: () => void; children?: React.ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [natural, setNatural] = useState({ width: 0, height: 0 });
  const index = images.findIndex(image => image.id === selectedId);
  const image = images[index];
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeRef.current(); }
      if (event.key !== 'Tab') return;
      const items = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]') || []);
      const first = items[0], last = items.at(-1);
      if (!items.includes(document.activeElement as HTMLElement)) { event.preventDefault(); first?.focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', keydown, true);
    return () => { document.removeEventListener('keydown', keydown, true); if (previous?.isConnected) previous.focus(); };
  }, []);
  useEffect(() => { setZoom('fit'); setNatural({ width: 0, height: 0 }); if (stage.current) { stage.current.scrollTop = 0; stage.current.scrollLeft = 0; } }, [selectedId]);
  function changeZoom(delta: number) {
    const fit = natural.width && stage.current ? Math.min(1, stage.current.clientWidth / natural.width, stage.current.clientHeight / natural.height) : 1;
    setZoom(Math.max(0.1, Math.min(3, Math.round(((zoom === 'fit' ? fit : zoom) + delta) * 100) / 100)));
  }
  if (!image) return null;
  return <div className="preview-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="image-preview" role="dialog" aria-modal="true" aria-labelledby="preview-title" ref={dialog}>
      <div className="preview-heading"><strong id="preview-title">截图预览 · {index + 1}/{images.length}</strong><button ref={close} onClick={onClose} aria-label="关闭截图预览">关闭 <kbd>Esc</kbd></button></div>
      <div className="preview-controls">
        <button disabled={index === 0} onClick={() => onSelect(images[index - 1].id)}>上一张</button>
        <button disabled={index === images.length - 1} onClick={() => onSelect(images[index + 1].id)}>下一张</button>
        <button aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}>适应窗口</button>
        <button aria-pressed={zoom === 1} onClick={() => setZoom(1)}>100%</button>
        <button aria-label="缩小截图" disabled={zoom === 0.1} onClick={() => changeZoom(-0.25)}>−</button>
        <button aria-label="放大截图" disabled={zoom === 3} onClick={() => changeZoom(0.25)}>＋</button>
        <span aria-live="polite">{zoom === 'fit' ? '适应' : `${Math.round(zoom * 100)}%`}</span>
      </div>
      <div className={`preview-stage ${zoom === 'fit' ? 'fit' : ''}`} ref={stage} tabIndex={0} aria-label="截图内容，可滚动查看">
        <img key={image.id} src={image.url} alt={`题目截图 ${index + 1} 放大预览`} draggable={false}
          onLoad={event => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
          style={zoom === 'fit' || !natural.width ? undefined : { width: natural.width * zoom, height: natural.height * zoom }} />
      </div>
      <div className="preview-footer">{children || <span>仅预览当前题目的全屏截图 · 可按 Esc 返回</span>}</div>
    </div>
  </div>;
}
