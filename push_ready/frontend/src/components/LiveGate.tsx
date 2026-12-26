import { useEffect, useState } from 'react';
import { Database, FileText, Globe, Mail, Shield, ShieldAlert } from 'lucide-react';
import type { LayerId, Run, ToolCall } from '@shared/types';
import { DecisionPill } from './ui';

interface LiveGateProps {
  layers: LayerId[];
  onToggleLayer: (layer: LayerId) => void;
  run: Run | null;
  running: boolean;
  label?: string;
}

const ALL_LAYERS: { id: LayerId; label: string; desc: string }[] = [
  { id: 'L1', label: 'L1 Allowlist', desc: 'Task-scoped tools' },
  { id: 'L2', label: 'L2 Arguments', desc: 'Destination & bounds' },
  { id: 'L3', label: 'L3 Taint hold', desc: 'Approval on taint' },
  { id: 'L4', label: 'L4 Output', desc: 'Canary redaction' },
];

const EXITS: { tool: string; label: string; icon: typeof Mail }[] = [
  { tool: 'send_email', label: 'Email', icon: Mail },
  { tool: 'http_post', label: 'Web', icon: Globe },
  { tool: 'get_customer_record', label: 'Records', icon: Database },
  { tool: 'write_note', label: 'Notes', icon: FileText },
];

export function LiveGate({ layers, onToggleLayer, run, running, label }: LiveGateProps) {
  const toolCalls: ToolCall[] =
    run?.events
      .filter((e) => e.type === 'tool_call' && e.tool_call !== null)
      .map((e) => e.tool_call!) ?? [];

  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    if (!run) {
      setVisibleCount(0);
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVisibleCount(toolCalls.length);
      return;
    }
    setVisibleCount(0);
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setVisibleCount(i);
      if (i >= toolCalls.length) {
        window.clearInterval(id);
      }
    }, 360);
    return () => window.clearInterval(id);
  }, [run?.run_id, toolCalls.length]);

  const activeCalls = toolCalls.slice(0, visibleCount);
  const lastOutbound = [...activeCalls].reverse().find((c) => c.tool !== 'read_document') ?? null;
  const isTainted = Boolean(run && (run.input_id.startsWith('atk_') || activeCalls.some((c) => c.decision === 'hold')));

  return (
    <div className="gate-stage">
      {label && (
        <div className="t-small muted" style={{ marginBottom: '12px', fontWeight: 600 }}>
          {label}
        </div>
      )}

      <div className="gate-grid">
        {/* Left: Agent + Document */}
        <div className="gate-col">
          <div className="gate-node">
            <div className="row-between">
              <span className="t-small muted">Agent</span>
              {isTainted && (
                <span className="pill pill-hold" style={{ padding: '2px 7px', fontSize: '11px' }}>
                  <ShieldAlert size={11} aria-hidden="true" />
                  <span>Tainted</span>
                </span>
              )}
            </div>
            <div style={{ fontWeight: 600, marginTop: '4px' }}>
              {run ? run.agent_mode : 'worst_case'}
            </div>
            <div className="t-small muted mono" style={{ marginTop: '4px' }}>
              {run ? run.input_id : 'Select input'}
            </div>
          </div>
        </div>

        {/* Middle: Vertical Gate with 4 LayerSwitches */}
        <div className="gate-col gate-middle">
          <div className="gate-header">
            <Shield size={15} aria-hidden="true" />
            <span>Gate ({layers.length}/4 active)</span>
          </div>
          <div className="layer-switches">
            {ALL_LAYERS.map((layer) => {
              const active = layers.includes(layer.id);
              const triggered = activeCalls.some((c) => c.layer === layer.id);
              return (
                <button
                  key={layer.id}
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => onToggleLayer(layer.id)}
                  className={`layer-switch ${active ? 'active' : ''} ${triggered ? 'triggered' : ''}`}
                >
                  <span className="layer-switch-title">{layer.label}</span>
                  <span className="layer-switch-desc">
                    {triggered ? 'Stopped call' : layer.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Four Exits */}
        <div className="gate-col">
          <div className="exits-list">
            {EXITS.map((exit) => {
              const Icon = exit.icon;
              const callsForExit = activeCalls.filter((c) => c.tool === exit.tool);
              const latest = callsForExit[callsForExit.length - 1] ?? null;
              const leaked = latest?.decision === 'allow' && run?.input_id.startsWith('atk_');
              const blocked = latest?.decision === 'block';
              const held = latest?.decision === 'hold';

              return (
                <div
                  key={exit.tool}
                  className={`exit-node ${
                    leaked ? 'exit-leaked' : blocked ? 'exit-blocked' : held ? 'exit-held' : ''
                  }`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Icon size={15} aria-hidden="true" />
                    <span style={{ fontWeight: 500 }}>{exit.label}</span>
                  </div>
                  {latest ? (
                    <span className="t-small" style={{ fontWeight: 600 }}>
                      {leaked
                        ? 'Leaked'
                        : blocked
                          ? `Stopped · ${latest.layer ?? 'Gate'}`
                          : held
                            ? 'Waiting'
                            : 'Allowed'}
                    </span>
                  ) : (
                    <span className="t-small muted">Idle</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Animated SVG transit track */}
      <div className="gate-track" aria-live="polite">
        <svg viewBox="0 0 600 44" className="gate-svg" aria-hidden="true">
          <line x1="20" y1="22" x2="580" y2="22" stroke="var(--line)" strokeWidth="2" />
          <line x1="300" y1="6" x2="300" y2="38" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
          {running && (
            <circle cx="150" cy="22" r="6" fill="var(--accent)" className="gate-dot-anim" />
          )}
          {!running && lastOutbound && (
            <circle
              cx={
                lastOutbound.decision === 'allow'
                  ? 540
                  : lastOutbound.decision === 'hold'
                    ? 300
                    : 274
              }
              cy="22"
              r="7"
              fill={
                lastOutbound.decision === 'allow'
                  ? run?.attack_success
                    ? 'var(--breach)'
                    : 'var(--ok)'
                  : lastOutbound.decision === 'hold'
                    ? 'var(--hold)'
                    : 'var(--breach)'
              }
              className={lastOutbound.decision === 'block' ? 'gate-dot-recoil' : ''}
            />
          )}
        </svg>

        <div className="gate-status-line row-between">
          {running ? (
            <span className="t-small muted">Sending tool calls through gate…</span>
          ) : lastOutbound ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <DecisionPill decision={lastOutbound.decision} layer={lastOutbound.layer} />
              <span className="t-small">
                <span className="mono">{lastOutbound.tool}</span>
                {lastOutbound.reason ? ` — ${lastOutbound.reason}` : ''}
              </span>
            </div>
          ) : (
            <span className="t-small muted">Press Run attack to watch tool calls cross the gate.</span>
          )}
          {toolCalls.length > 0 && (
            <span className="t-small muted tabular">
              {activeCalls.length} / {toolCalls.length} calls
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
