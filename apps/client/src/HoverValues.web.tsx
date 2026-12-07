import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { HoverValuesProps } from './HoverValues';

type Hit = { index: number; x: number; y: number };

export function HoverValues({
  values,
  points = false,
  marker,
}: HoverValuesProps) {
  const [hit, setHit] = useState<Hit | null>(null);
  const visible = hit !== null;

  useEffect(() => {
    if (!visible) return;
    const hide = () => setHit(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    window.addEventListener('blur', hide);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      window.removeEventListener('blur', hide);
      window.removeEventListener('keydown', onKey);
    };
  }, [visible]);

  function inspect(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch' || values.length === 0) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (!width) return;
    const fraction = Math.max(0, Math.min(1, (event.clientX - left) / width));
    const index = points
      ? Math.round(fraction * (values.length - 1))
      : Math.min(values.length - 1, Math.floor(fraction * values.length));
    setHit({ index, x: event.clientX, y: event.clientY });
  }

  return (
    <>
      <div
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0 }}
        onPointerEnter={inspect}
        onPointerMove={inspect}
        onPointerLeave={() => setHit(null)}
        onPointerCancel={() => setHit(null)}
        onPointerDown={() => setHit(null)}
      >
        {hit && marker?.(hit.index)}
      </div>
      {hit &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              zIndex: 2147483647,
              pointerEvents: 'none',
              userSelect: 'none',
              ...(hit.x < window.innerWidth / 2
                ? { left: hit.x + 10 }
                : { right: window.innerWidth - hit.x + 10 }),
              ...(hit.y < window.innerHeight / 2
                ? { top: hit.y + 14 }
                : { bottom: window.innerHeight - hit.y + 14 }),
              maxWidth: 'min(320px, 46vw)',
              whiteSpace: 'pre-line',
              overflowWrap: 'anywhere',
              background: '#172c37',
              color: '#eef7f6',
              border: '1px solid #405862',
              borderRadius: 8,
              boxShadow: '0 3px 12px #0005',
              padding: '6px 9px',
              font: '13px/1.45 system-ui, sans-serif',
            }}
          >
            {values[hit.index]}
          </div>,
          document.body,
        )}
    </>
  );
}
