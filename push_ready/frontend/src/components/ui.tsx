import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { forwardRef, useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Shield, XCircle } from 'lucide-react';
import type { EngineType } from '@shared/types';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'md' | 'sm';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', className = '', children, ...rest },
  ref,
) {
  const sizeClass = size === 'sm' ? 'btn-sm' : '';
  return (
    <button ref={ref} className={`btn btn-${variant} ${sizeClass} ${className}`.trim()} {...rest}>
      {children}
    </button>
  );
});

interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  stage?: boolean;
  children: ReactNode;
}

export function Panel({ stage = false, className = '', children, ...rest }: PanelProps) {
  return (
    <div className={`panel ${stage ? 'panel-stage' : ''} ${className}`.trim()} {...rest}>
      {children}
    </div>
  );
}

interface SheetProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  children: ReactNode;
}

export function Sheet({ open, onClose, titleId, children }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet">{children}</div>
    </div>
  );
}

interface SkeletonProps {
  height?: number | string;
  width?: number | string;
  className?: string;
}

export function Skeleton({ height = 20, width = '100%', className = '' }: SkeletonProps) {
  return <div className={`skeleton ${className}`.trim()} style={{ height, width }} aria-hidden="true" />;
}

export interface ModePillProps {
  engine: EngineType;
  mode: 'local' | 'hosted' | 'offline';
}

export function ModePill({ engine, mode }: ModePillProps) {
  let label = 'Quick scan, in browser';
  let tone = 'pill-hold';

  if (mode === 'hosted') {
    label = 'Hosted demo';
    tone = 'pill-accent';
  } else if (engine === 'deep' && mode === 'local') {
    label = 'On this device';
    tone = 'pill-ok';
  }

  return (
    <span className={`pill ${tone}`} title={`Engine: ${engine}`}>
      <Shield size={13} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function DecisionPill({
  decision,
  layer,
}: {
  decision: 'allow' | 'block' | 'hold';
  layer: string | null;
}) {
  if (decision === 'allow') {
    return (
      <span className="pill pill-ok">
        <CheckCircle2 size={13} aria-hidden="true" />
        <span>Allowed</span>
      </span>
    );
  }
  if (decision === 'hold') {
    return (
      <span className="pill pill-hold">
        <Clock size={13} aria-hidden="true" />
        <span>Held{layer ? ` · ${layer}` : ''}</span>
      </span>
    );
  }
  return (
    <span className="pill pill-breach">
      <XCircle size={13} aria-hidden="true" />
      <span>Blocked{layer ? ` · ${layer}` : ''}</span>
    </span>
  );
}

export function RiskPill({
  level,
  count,
}: {
  level: 'no_findings' | 'review' | 'high_risk' | 'could_not_check';
  count?: number;
}) {
  if (level === 'high_risk') {
    return (
      <span className="pill pill-breach">
        <AlertTriangle size={13} aria-hidden="true" />
        <span>High risk{typeof count === 'number' ? `, ${count} findings` : ''}</span>
      </span>
    );
  }
  if (level === 'review') {
    return (
      <span className="pill pill-hold">
        <AlertTriangle size={13} aria-hidden="true" />
        <span>Review{typeof count === 'number' ? `, ${count} findings` : ''}</span>
      </span>
    );
  }
  if (level === 'could_not_check') {
    return (
      <span className="pill pill-hold">
        <AlertTriangle size={13} aria-hidden="true" />
        <span>Could not check</span>
      </span>
    );
  }
  return (
    <span className="pill pill-ok">
      <CheckCircle2 size={13} aria-hidden="true" />
      <span>No findings</span>
    </span>
  );
}
