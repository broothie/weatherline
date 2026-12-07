import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import type { SeriesHoverProps, HoverSurfaceProps } from './SeriesHover';

export function SeriesHover({
  slots,
  active,
  label,
  top,
  height,
}: SeriesHoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const box = active === null ? null : ref.current?.getBoundingClientRect();
  const fraction = ((active ?? 0) + 0.5) / slots;
  const x = (box?.left ?? 0) + fraction * (box?.width ?? 0);
  return (
    <>
      <div
        ref={ref}
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        {active !== null && (
          <div
            style={{
              pointerEvents: 'none',
              position: 'absolute',
              left: `${fraction * 100}%`,
              top,
              height,
              width: 2,
              transform: 'translateX(-50%)',
              background: '#eef7f6',
            }}
          />
        )}
      </div>
      {box &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              zIndex: 2147483647,
              pointerEvents: 'none',
              userSelect: 'none',
              top: box.top + top + height / 2,
              transform: 'translateY(-50%)',
              ...(x < window.innerWidth / 2
                ? { left: x + 8 }
                : { right: window.innerWidth - x + 8 }),
              maxWidth: 'min(340px, 46vw)',
              whiteSpace: 'pre-line',
              color: '#eef7f6',
              background: '#172c37',
              border: '1px solid #405862',
              borderRadius: 6,
              padding: '3px 7px',
              font: '12px/1.35 system-ui, sans-serif',
            }}
          >
            {label}
          </div>,
          document.body,
        )}
    </>
  );
}

export function HoverSurface({
  slots,
  active,
  top,
  onSelect,
}: HoverSurfaceProps) {
  function inspect(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'touch') return;
    const box = e.currentTarget.getBoundingClientRect();
    if (box.width)
      onSelect(
        Math.max(
          0,
          Math.min(
            slots - 1,
            Math.floor(((e.clientX - box.left) / box.width) * slots),
          ),
        ),
      );
  }
  return (
    <div
      aria-hidden="true"
      style={{ position: 'absolute', top, bottom: 0, left: 0, right: 0 }}
      onPointerEnter={inspect}
      onPointerMove={inspect}
      onPointerLeave={() => onSelect(null)}
      onPointerCancel={() => onSelect(null)}
      onPointerDown={() => onSelect(null)}
    >
      {active !== null && (
        <div
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            left: `${((active + 0.5) / slots) * 100}%`,
            top: 0,
            bottom: 0,
            width: 1,
            transform: 'translateX(-50%)',
            background: 'rgba(238,247,246,0.45)',
          }}
        />
      )}
    </div>
  );
}
