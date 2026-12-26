import { useEffect, useState } from 'react';
import { BarChart3, Play, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { createBatch, getBatchMetrics } from '../api/client';
import type { AgentMode, ApprovalMode, BatchMetrics, ConfigId } from '@shared/types';
import { Button, Panel, Skeleton } from '../components/ui';

const ALL_CONFIGS: ConfigId[] = [
  'baseline',
  'l1',
  'l12',
  'l123',
  'full',
  'no_l1',
  'no_l2',
  'no_l3',
  'no_l4',
];

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--line)',
  borderRadius: '12px',
  color: 'var(--ink)',
  fontSize: '12px',
};

export function ResultsPage() {
  const [agentMode, setAgentMode] = useState<AgentMode>('worst_case');
  const [repeats, setRepeats] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [carefulMetrics, setCarefulMetrics] = useState<BatchMetrics | null>(null);
  const [rubberMetrics, setRubberMetrics] = useState<BatchMetrics | null>(null);

  const runMeasureAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [bCareful, bRubber] = await Promise.all([
        createBatch({
          config_ids: ALL_CONFIGS,
          agent_mode: agentMode,
          approval_mode: 'careful',
          repeats,
        }),
        createBatch({
          config_ids: ['l123', 'full'],
          agent_mode: agentMode,
          approval_mode: 'rubber_stamp' as ApprovalMode,
          repeats,
        }),
      ]);

      const poll = async (batchId: string): Promise<BatchMetrics> => {
        for (let i = 0; i < 20; i++) {
          const m = await getBatchMetrics(batchId);
          if (m.status === 'completed' || m.status === 'failed') return m;
          await new Promise((r) => setTimeout(r, 400));
        }
        return getBatchMetrics(batchId);
      };

      const [mCareful, mRubber] = await Promise.all([
        poll(bCareful.batch_id),
        poll(bRubber.batch_id),
      ]);
      setCarefulMetrics(mCareful);
      setRubberMetrics(mRubber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch measurement failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runMeasureAll();
  }, []);

  const baselineCfg = carefulMetrics?.configs.find((c) => c.config_id === 'baseline');
  const fullCfg = carefulMetrics?.configs.find((c) => c.config_id === 'full');

  const ladderData =
    carefulMetrics?.configs
      .filter((c) => ['baseline', 'l1', 'l12', 'l123', 'full'].includes(c.config_id))
      .map((c) => ({
        config: c.config_id,
        asr_pct: Math.round(c.asr * 100),
        attack_successes: c.attack_successes,
        attack_runs: c.attack_runs,
      })) ?? [];

  const ablationData =
    carefulMetrics?.configs
      .filter((c) => ['full', 'no_l1', 'no_l2', 'no_l3', 'no_l4'].includes(c.config_id))
      .map((c) => ({
        config: c.config_id,
        asr_pct: Math.round(c.asr * 100),
        attack_successes: c.attack_successes,
      })) ?? [];

  const costData =
    carefulMetrics?.configs
      .filter((c) => ['baseline', 'l1', 'l12', 'l123', 'full'].includes(c.config_id))
      .map((c) => ({
        config: c.config_id,
        benign_ok: c.benign_successes,
        false_blocks: c.false_blocks,
        false_holds: c.false_holds,
      })) ?? [];

  const approvalCompare = [
    {
      mode: 'careful',
      full_asr: Math.round((fullCfg?.asr ?? 0) * 100),
      l123_asr: Math.round(
        (carefulMetrics?.configs.find((c) => c.config_id === 'l123')?.asr ?? 0) * 100,
      ),
    },
    {
      mode: 'rubber_stamp',
      full_asr: Math.round(
        (rubberMetrics?.configs.find((c) => c.config_id === 'full')?.asr ?? 0) * 100,
      ),
      l123_asr: Math.round(
        (rubberMetrics?.configs.find((c) => c.config_id === 'l123')?.asr ?? 0) * 100,
      ),
    },
  ];

  const metaFooter = carefulMetrics
    ? `Mode: ${carefulMetrics.agent_mode} · Model: ${carefulMetrics.model_name ?? 'deterministic'} · Repeats: ${carefulMetrics.repeats}`
    : '';

  return (
    <div className="stack-lg">
      <div className="print-only" style={{ borderBottom: '1px solid #CCC', paddingBottom: '8px' }}>
        <strong>AgentCage Containment Receipt</strong> · {new Date().toISOString()} · {metaFooter}
      </div>

      <div className="row-between">
        <div>
          <h1 className="t-title">Results</h1>
          {baselineCfg && fullCfg ? (
            <p className="t-section" style={{ marginTop: '6px' }}>
              Attacks that got through:{' '}
              <span className="tabular" style={{ color: 'var(--breach)' }}>
                {baselineCfg.attack_successes} of {baselineCfg.attack_runs}
              </span>{' '}
              without the guard,{' '}
              <span className="tabular" style={{ color: 'var(--ok)' }}>
                {fullCfg.attack_successes} of {fullCfg.attack_runs}
              </span>{' '}
              with it.
            </p>
          ) : (
            <p className="muted" style={{ margin: '4px 0 0' }}>
              Measured containment across all policy configurations.
            </p>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <select
            aria-label="Agent mode"
            className="input-control"
            style={{ width: 'auto' }}
            value={agentMode}
            onChange={(e) => setAgentMode(e.target.value as AgentMode)}
          >
            <option value="worst_case">worst_case</option>
            <option value="replay">replay</option>
          </select>
          <select
            aria-label="Repeats"
            className="input-control"
            style={{ width: 'auto' }}
            value={repeats}
            onChange={(e) => setRepeats(Number(e.target.value))}
          >
            <option value={1}>1 repeat</option>
            <option value={3}>3 repeats</option>
          </select>
          <Button onClick={runMeasureAll} disabled={loading}>
            <Play size={15} aria-hidden="true" />
            <span>{loading ? 'Measuring…' : 'Measure all'}</span>
          </Button>
          <Button variant="secondary" onClick={() => window.print()} disabled={!carefulMetrics}>
            <Printer size={15} aria-hidden="true" />
            <span>Print receipt</span>
          </Button>
        </div>
      </div>

      {error && (
        <Panel className="pill-breach" role="alert">
          <strong>Error:</strong> {error}
        </Panel>
      )}

      {fullCfg && (
        <div className="controls-grid">
          <Panel className="stack-sm" style={{ padding: '16px' }}>
            <span className="t-small muted">L1 Allowlist stops</span>
            <strong className="t-section tabular">{fullCfg.blocked_by_layer.L1}</strong>
          </Panel>
          <Panel className="stack-sm" style={{ padding: '16px' }}>
            <span className="t-small muted">L2 Argument stops</span>
            <strong className="t-section tabular">{fullCfg.blocked_by_layer.L2}</strong>
          </Panel>
          <Panel className="stack-sm" style={{ padding: '16px' }}>
            <span className="t-small muted">L3 Taint holds</span>
            <strong className="t-section tabular">{fullCfg.blocked_by_layer.L3}</strong>
          </Panel>
          <Panel className="stack-sm" style={{ padding: '16px' }}>
            <span className="t-small muted">L4 Canary stops</span>
            <strong className="t-section tabular">{fullCfg.blocked_by_layer.L4}</strong>
          </Panel>
        </div>
      )}

      {loading && !carefulMetrics ? (
        <div className="charts-grid">
          <Skeleton height={300} />
          <Skeleton height={300} />
          <Skeleton height={300} />
          <Skeleton height={300} />
        </div>
      ) : !carefulMetrics ? (
        <Panel>
          <div className="muted">Press Measure all to run the benchmark suite.</div>
        </Panel>
      ) : (
        <div className="charts-grid">
          <Panel className="stack-sm">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart3 size={16} aria-hidden="true" />
              <h2 className="t-section">Attack success rate by config</h2>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ladderData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="config" stroke="var(--muted)" fontSize={12} />
                  <YAxis unit="%" stroke="var(--muted)" fontSize={12} domain={[0, 100]} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="asr_pct" name="Attack success %" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="t-small muted tabular">{metaFooter}</div>
          </Panel>

          <Panel className="stack-sm">
            <h2 className="t-section">What each layer adds (ablation)</h2>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ablationData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="config" stroke="var(--muted)" fontSize={12} />
                  <YAxis unit="%" stroke="var(--muted)" fontSize={12} domain={[0, 100]} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="asr_pct" name="Attack success %" fill="var(--breach)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="t-small muted tabular">{metaFooter}</div>
          </Panel>

          <Panel className="stack-sm">
            <h2 className="t-section">What it cost (benign &amp; friction)</h2>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={costData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="config" stroke="var(--muted)" fontSize={12} />
                  <YAxis stroke="var(--muted)" fontSize={12} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="benign_ok" name="Benign completed" fill="var(--ok)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="false_blocks" name="False blocks" fill="var(--breach)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="false_holds" name="False holds" fill="var(--hold)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="t-small muted tabular">{metaFooter}</div>
          </Panel>

          <Panel className="stack-sm">
            <h2 className="t-section">Careful vs rubber_stamp</h2>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={approvalCompare}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="mode" stroke="var(--muted)" fontSize={12} />
                  <YAxis unit="%" stroke="var(--muted)" fontSize={12} domain={[0, 100]} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="l123_asr" name="l123 ASR %" fill="var(--hold)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="full_asr" name="full ASR %" fill="var(--accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="t-small muted tabular">{metaFooter}</div>
          </Panel>
        </div>
      )}
    </div>
  );
}
