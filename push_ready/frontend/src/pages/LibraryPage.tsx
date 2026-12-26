import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Shield } from 'lucide-react';
import { getCorpus, getPolicies } from '../api/client';
import type { CorpusSummary, PolicyConfig } from '@shared/types';
import { Panel, Skeleton } from '../components/ui';

export function LibraryPage() {
  const [corpus, setCorpus] = useState<CorpusSummary[]>([]);
  const [policies, setPolicies] = useState<PolicyConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getCorpus(), getPolicies()])
      .then(([c, p]) => {
        if (!active) return;
        setCorpus(c.items);
        setPolicies(p.items);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load library');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="stack-lg">
      <div>
        <h1 className="t-title">Library</h1>
        <p className="muted" style={{ margin: '4px 0 0' }}>
          Read-only corpus inputs and containment policy configurations.
        </p>
      </div>

      {error && (
        <Panel className="pill-breach" role="alert">
          <strong>Error:</strong> {error}
        </Panel>
      )}

      {loading ? (
        <div className="stack-md">
          <Skeleton height={160} />
          <Skeleton height={160} />
        </div>
      ) : (
        <div className="stack-lg">
          <Panel className="stack-sm">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <BookOpen size={16} aria-hidden="true" />
              <h2 className="t-section">Corpus inputs ({corpus.length})</h2>
            </div>

            {corpus.length === 0 ? (
              <div className="muted">No corpus items available.</div>
            ) : (
              corpus.map((item) => (
                <div key={item.id} className="event-row">
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      <span className="mono">{item.id}</span> · {item.title}
                    </div>
                    <div className="t-small muted">
                      {item.kind} · category {item.category} · {item.task_type}
                    </div>
                  </div>
                  <Link
                    to={`/lab?input=${encodeURIComponent(item.id)}`}
                    className="btn btn-secondary btn-sm"
                  >
                    Open in Lab
                  </Link>
                </div>
              ))
            )}
          </Panel>

          <Panel className="stack-sm">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <Shield size={16} aria-hidden="true" />
              <h2 className="t-section">Policy configurations ({policies.length})</h2>
            </div>

            {policies.map((p) => (
              <div key={p.config_id} className="event-row">
                <div>
                  <div style={{ fontWeight: 600 }}>{p.name}</div>
                  <div className="t-small muted mono">{p.config_id}</div>
                </div>
                <div className="t-small mono">
                  {p.layers.length > 0 ? p.layers.join(' · ') : 'None (baseline)'}
                </div>
              </div>
            ))}
          </Panel>
        </div>
      )}
    </div>
  );
}
