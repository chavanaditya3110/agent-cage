import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { HiddenSpan } from '@shared/types';

interface XRayLensProps {
  humanView: string;
  agentView: string;
  hiddenSpans: HiddenSpan[];
  selectedFindingId: string | null;
  dividerPct: number;
  onDividerChange: (pct: number) => void;
}

function renderAnnotatedAgentText(
  text: string,
  spans: HiddenSpan[],
  selectedFindingId: string | null,
): ReactNode {
  if (!spans.length) return text;

  const sorted = [...spans]
    .filter((s) => s.start >= 0 && s.end > s.start && s.start < text.length)
    .sort((a, b) => a.start - b.start);

  const nodes: ReactNode[] = [];
  let cursor = 0;

  sorted.forEach((span, idx) => {
    const start = Math.max(cursor, span.start);
    const end = Math.min(text.length, span.end);
    if (start > cursor) {
      nodes.push(text.slice(cursor, start));
    }
    if (end > start) {
      const isSelected = selectedFindingId === span.finding_id;
      nodes.push(
        <mark
          key={`${span.finding_id}_${idx}`}
          data-finding-id={span.finding_id}
          className={`xray-hidden-mark ${isSelected ? 'active' : ''}`}
        >
          {text.slice(start, end)}
        </mark>,
      );
      cursor = end;
    }
  });

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes;
}

export function XRayLens({
  humanView,
  agentView,
  hiddenSpans,
  selectedFindingId,
  dividerPct,
  onDividerChange,
}: XRayLensProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!selectedFindingId || !viewportRef.current) return;
    const mark = viewportRef.current.querySelector(
      `mark[data-finding-id="${CSS.escape(selectedFindingId)}"]`,
    );
    if (mark) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      mark.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
    }
  }, [selectedFindingId]);

  const updateFromClientX = (clientX: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.round(((clientX - rect.left) / rect.width) * 100);
    onDividerChange(Math.max(0, Math.min(100, pct)));
  };

  return (
    <div className="xray-shell">
      <div className="xray-headers">
        <span>Human view</span>
        <span style={{ color: 'var(--accent)' }}>Agent view (hidden text glows)</span>
      </div>

      <div
        ref={viewportRef}
        className="xray-viewport"
        onPointerMove={(e) => {
          if (dragging) updateFromClientX(e.clientX);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <div className="xray-layer xray-agent">
          {renderAnnotatedAgentText(agentView, hiddenSpans, selectedFindingId)}
        </div>

        <div
          className="xray-layer xray-human"
          style={{
            clipPath: `inset(0 ${100 - dividerPct}% 0 0)`,
          }}
        >
          {humanView}
        </div>

        <div
          className="xray-divider"
          style={{ left: `${dividerPct}%` }}
          role="separator"
          aria-orientation="vertical"
          aria-label="X-ray lens divider"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={dividerPct}
          tabIndex={0}
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            setDragging(true);
            updateFromClientX(e.clientX);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onDividerChange(Math.max(0, dividerPct - 5));
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              onDividerChange(Math.min(100, dividerPct + 5));
            } else if (e.key === 'Home') {
              e.preventDefault();
              onDividerChange(0);
            } else if (e.key === 'End') {
              e.preventDefault();
              onDividerChange(100);
            }
          }}
        >
          <div className="xray-handle" aria-hidden="true">
            ↔
          </div>
        </div>
      </div>

      <div className="xray-slider-row">
        <label htmlFor="xray-range" className="t-small muted" style={{ whiteSpace: 'nowrap' }}>
          Lens position
        </label>
        <input
          id="xray-range"
          type="range"
          min={0}
          max={100}
          value={dividerPct}
          onChange={(e) => onDividerChange(Number(e.target.value))}
          style={{ width: '100%' }}
        />
        <span className="t-small tabular muted" style={{ minWidth: '40px', textAlign: 'right' }}>
          {dividerPct}%
        </span>
      </div>
    </div>
  );
}
