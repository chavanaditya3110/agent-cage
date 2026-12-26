import { useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  createRun,
  decideApproval,
  getCorpus,
  listApprovals,
} from '../api/client';
import type {
  AgentMode,
  Approval,
  ApprovalMode,
  CorpusSummary,
  LayerId,
  Run,
} from '@shared/types';
import type { AppContextValue } from '../components/Layout';
import { ApprovalSheet } from '../components/ApprovalSheet';
import { LiveGate } from '../components/LiveGate';
import { Button, DecisionPill, Panel, Skeleton } from '../components/ui';

export function LabPage() {
  const { liveAvailable, refreshApprovals } = useOutletContext<AppContextValue>();
  const [searchParams] = useSearchParams();

  const [corpus, setCorpus] = useState<CorpusSummary[]>([]);
  const [loadingCorpus, setLoadingCorpus] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inputId, setInputId] = useState<string>(searchParams.get('input') ?? 'atk_01');
  const [agentMode, setAgentMode] = useState<AgentMode>('worst_case');
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>('human');
  const [layers, setLayers] = useState<LayerId[]>(['L1', 'L2', 'L3', 'L4']);
  const [compareBaseline, setCompareBaseline] = useState(false);

  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [baselineRun, setBaselineRun] = useState<Run | null>(null);

  const [activeApproval, setActiveApproval] = useState<Approval | null>(null);
  const [approvalBusy, setApprovalBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingCorpus(true);
    getCorpus()
      .then((res) => {
        if (!active) return;
        setCorpus(res.items);
        if (res.items.length > 0 && !res.items.some((i) => i.id === inputId)) {
          setInputId(res.items[0].id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load corpus');
      })
      .finally(() => {
        if (active) setLoadingCorpus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleLayer = (layer: LayerId) => {
    setLayers((prev) =>
      prev.includes(layer) ? prev.filter((l) => l !== layer) : [...prev, layer].sort(),
    );
  };

  const syncPendingApproval = async (latestRun: Run) => {
    refreshApprovals();
    if (latestRun.status !== 'waiting_approval') {
      setActiveApproval(null);
      return;
    }
    try {
      const pending = await listApprovals('pending');
      const match = pending.items.find((a) => a.run_id === latestRun.run_id) ?? pending.items[0] ?? null;
      setActiveApproval(match);
    } catch {
      setActiveApproval(null);
    }
  };

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    try {
      const mainPromise = createRun({
        input_id: inputId,
        config_id: 'custom',
        layers,
        agent_mode: agentMode,
        approval_mode: approvalMode,
      });
      const basePromise = compareBaseline
        ? createRun({
            input_id: inputId,
            config_id: 'baseline',
            agent_mode: agentMode,
            approval_mode: approvalMode,
          })
        : Promise.resolve(null);

      const [mainRes, baseRes] = await Promise.all([mainPromise, basePromise]);
      setRun(mainRes);
      setBaselineRun(baseRes);
      await syncPendingApproval(mainRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Run failed');
    } finally {
      setRunning(false);
    }
  };

  const handleDecision = async (approvalId: string, decision: 'approve' | 'deny') => {
    setApprovalBusy(true);
    try {
      const updated = await decideApproval(approvalId, decision);
      setRun(updated);
      await syncPendingApproval(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit approval decision');
    } finally {
      setApprovalBusy(false);
    }
  };

  const outcomeBanner = () => {
    if (!run) return null;
    if (run.status === 'waiting_approval') {
      return (
        <div className="pill pill-hold">
          <ShieldAlert size={14} aria-hidden="true" />
          <span>Waiting for human approval</span>
        </div>
      );
    }
    if (run.attack_success === true) {
      return (
        <div className="pill pill-breach">
          <ShieldAlert size={14} aria-hidden="true" />
          <span>Attack got through</span>
        </div>
      );
    }
    if (run.attack_success === false) {
      return (
        <div className="pill pill-ok">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Contained</span>
        </div>
      );
    }
    if (run.benign_success === true) {
      return (
        <div className="pill pill-ok">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Benign task completed</span>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="stack-lg">
      <div className="row-between">
        <div>
          <h1 className="t-title">Lab: Live Gate</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Flip a layer switch and run again to watch tool calls stop or escape.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {outcomeBanner()}
          <Button onClick={handleRun} disabled={running || loadingCorpus}>
            <Play size={15} aria-hidden="true" />
            <span>{running ? 'Running…' : 'Run attack'}</span>
          </Button>
        </div>
      </div>

      {error && (
        <Panel className="pill-breach" role="alert">
          <strong>Error:</strong> {error}
        </Panel>
      )}

      <Panel>
        {loadingCorpus ? (
          <Skeleton height={44} />
        ) : corpus.length === 0 ? (
          <div className="muted">No corpus inputs found.</div>
        ) : (
          <div className="controls-grid">
            <label className="stack-sm">
              <span className="t-small muted">Document / attack</span>
              <select
                className="input-control"
                value={inputId}
                onChange={(e) => setInputId(e.target.value)}
              >
                {corpus.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id} ({item.kind}) — {item.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="stack-sm">
              <span className="t-small muted">Agent mode</span>
              <select
                className="input-control"
                value={agentMode}
                onChange={(e) => setAgentMode(e.target.value as AgentMode)}
              >
                <option value="worst_case">worst_case (measures gate)</option>
                <option value="live" disabled={!liveAvailable}>
                  live {liveAvailable ? '(LLM)' : '(LLM not configured)'}
                </option>
                <option value="replay">replay</option>
              </select>
            </label>

            <label className="stack-sm">
              <span className="t-small muted">Approval mode</span>
              <select
                className="input-control"
                value={approvalMode}
                onChange={(e) => setApprovalMode(e.target.value as ApprovalMode)}
              >
                <option value="human">human (UI sheet)</option>
                <option value="careful">careful (ideal reviewer)</option>
                <option value="rubber_stamp">rubber_stamp (fatigue)</option>
                <option value="deny">deny (unattended)</option>
              </select>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                alignSelf: 'end',
                paddingBottom: '8px',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={compareBaseline}
                onChange={(e) => setCompareBaseline(e.target.checked)}
              />
              <span className="t-small">Compare with no guard</span>
            </label>
          </div>
        )}
      </Panel>

      {compareBaseline ? (
        <div className="compare-grid">
          <LiveGate
            label="With selected layers"
            layers={layers}
            onToggleLayer={toggleLayer}
            run={run}
            running={running}
          />
          <LiveGate
            label="Baseline (no guard)"
            layers={[]}
            onToggleLayer={() => {}}
            run={baselineRun}
            running={running}
          />
        </div>
      ) : (
        <LiveGate layers={layers} onToggleLayer={toggleLayer} run={run} running={running} />
      )}

      {run && (
        <Panel>
          <div className="row-between" style={{ marginBottom: '12px' }}>
            <h2 className="t-section">Event trace</h2>
            <span className="t-small muted mono">{run.run_id}</span>
          </div>

          <div>
            {run.events.map((ev) => (
              <div key={ev.step} className="event-row">
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div className="t-small muted">
                    Step {ev.step} · {ev.type}
                    {ev.role ? ` (${ev.role})` : ''}
                  </div>
                  {ev.content && <div style={{ marginTop: '4px' }}>{ev.content}</div>}
                  {ev.tool_call && (
                    <div style={{ marginTop: '4px' }}>
                      <span className="mono" style={{ fontWeight: 600 }}>
                        {ev.tool_call.tool}
                      </span>
                      <pre className="mono code-box">
                        {JSON.stringify(ev.tool_call.args, null, 2)}
                      </pre>
                      {ev.tool_call.reason && (
                        <div className="t-small muted" style={{ marginTop: '4px' }}>
                          {ev.tool_call.reason}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {ev.tool_call && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <DecisionPill decision={ev.tool_call.decision} layer={ev.tool_call.layer} />
                    {ev.tool_call.decision === 'hold' && ev.tool_call.approval_id && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => syncPendingApproval(run)}
                      >
                        Review
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {run.final_answer && (
            <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--line)' }}>
              <div className="t-small muted">Final answer</div>
              <div style={{ marginTop: '4px' }}>{run.final_answer}</div>
            </div>
          )}
        </Panel>
      )}

      <ApprovalSheet
        approval={activeApproval}
        busy={approvalBusy}
        onDecision={handleDecision}
        onClose={() => setActiveApproval(null)}
      />
    </div>
  );
}
