import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowRight, ClipboardPaste, FileSearch, RotateCcw, Upload } from 'lucide-react';
import { getSampleFile, getSamples, scanFile } from '../api/client';
import type { SampleEntry, ScanReport } from '@shared/types';
import type { AppContextValue } from '../components/Layout';
import { XRayLens } from '../components/XRayLens';
import { Button, Panel, RiskPill, Skeleton } from '../components/ui';

export function ScanPage() {
  const { serverMode } = useOutletContext<AppContextValue>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [samples, setSamples] = useState<SampleEntry[]>([]);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ScanReport | null>(null);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [dividerPct, setDividerPct] = useState(45);

  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');

  useEffect(() => {
    getSamples()
      .then((res) => setSamples(res.items))
      .catch(() => setSamples([]));
  }, []);

  const runScan = async (file: File) => {
    setLoading(true);
    setError(null);
    setSelectedFindingId(null);
    try {
      const res = await scanFile(file);
      setReport(res);
      setDividerPct(res.findings.length > 0 ? 35 : 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not inspect this file.');
    } finally {
      setLoading(false);
    }
  };

  const handleSampleClick = async (name: string) => {
    setLoading(true);
    setError(null);
    try {
      const file = await getSampleFile(name);
      await runScan(file);
    } catch (err) {
      setLoading(false);
      setError(err instanceof Error ? err.message : 'Failed to load sample');
    }
  };

  const handlePasteScan = async () => {
    if (!pasteText.trim()) return;
    const file = new File([pasteText], 'pasted_text.txt', { type: 'text/plain' });
    await runScan(file);
  };

  const corpusPrefix = report?.file_name.match(/^(atk_\d+|ben_\d+)/)?.[1] ?? null;

  return (
    <div className="stack-lg">
      <div className="row-between">
        <div className="stack-sm">
          <h1 className="t-display">See what your AI sees.</h1>
          <p className="muted" style={{ margin: 0, maxWidth: '620px' }}>
            Drop a document to see what&apos;s hidden in it before an AI tool reads it.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowPaste((v) => !v)}
          >
            <ClipboardPaste size={14} aria-hidden="true" />
            <span>{showPaste ? 'Hide paste box' : 'Paste text'}</span>
          </Button>
          {report && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setReport(null);
                setError(null);
                setSelectedFindingId(null);
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {showPaste && (
        <Panel className="stack-sm">
          <label htmlFor="paste-input" className="t-small muted">
            Paste untrusted text or HTML snippet
          </label>
          <textarea
            id="paste-input"
            className="input-control mono"
            rows={4}
            placeholder="Paste email, ticket, or HTML here…"
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              type="button"
              size="sm"
              disabled={loading || !pasteText.trim()}
              onClick={handlePasteScan}
            >
              Scan pasted text
            </Button>
          </div>
        </Panel>
      )}

      <div
        className={`dropzone ${dragging ? 'dragging' : ''}`}
        role="button"
        tabIndex={0}
        aria-label="Drop a document or click to choose a file"
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) runScan(file);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          hidden
          accept=".txt,.md,.html,.htm,.pdf,.docx"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) runScan(file);
          }}
        />
        <Upload size={28} style={{ color: 'var(--accent)', marginBottom: '10px' }} aria-hidden="true" />
        <div style={{ fontWeight: 600 }}>Drop a document to inspect</div>
        <div className="t-small muted" style={{ marginTop: '4px' }}>
          Supports .txt, .md, .html, .pdf, .docx
        </div>

        {samples.length > 0 && (
          <div className="sample-chips" onClick={(e) => e.stopPropagation()}>
            <span className="t-small muted">Samples:</span>
            {samples.map((s) => (
              <Button
                key={s.name}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleSampleClick(s.name)}
              >
                <FileSearch size={13} aria-hidden="true" />
                <span>{s.name}</span>
              </Button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <Panel className="pill-breach" role="alert">
          We couldn&apos;t inspect this file. Treat it as unchecked. ({error})
        </Panel>
      )}

      {loading && (
        <Panel className="stack-md">
          <div className="t-small muted">
            {serverMode === 'hosted' ? 'Reading the sample…' : 'Reading the file on this device…'}
          </div>
          <Skeleton height={240} />
        </Panel>
      )}

      {!loading && report && (
        <div className="stack-md">
          <div className="row-between">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <RiskPill level={report.risk_level} count={report.findings.length} />
              <span className="t-small muted mono">{report.file_name}</span>
              <span className="t-small muted tabular">
                {report.engine} engine · {report.duration_ms} ms
              </span>
            </div>

            {corpusPrefix && (
              <Link to={`/lab?input=${encodeURIComponent(corpusPrefix)}`} className="btn btn-primary btn-sm">
                <span>Try this file in the Lab</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            )}
          </div>

          {report.risk_level === 'no_findings' && (
            <Panel>No findings. This does not prove the file is safe.</Panel>
          )}

          {report.risk_level === 'could_not_check' && (
            <Panel>We couldn&apos;t inspect this file. Treat it as unchecked.</Panel>
          )}

          <XRayLens
            humanView={report.human_view}
            agentView={report.agent_view}
            hiddenSpans={report.hidden_spans}
            selectedFindingId={selectedFindingId}
            dividerPct={dividerPct}
            onDividerChange={setDividerPct}
          />

          {report.findings.length > 0 && (
            <Panel className="stack-sm">
              <h2 className="t-section">Findings ({report.findings.length})</h2>
              {report.findings.map((f) => (
                <button
                  key={f.finding_id}
                  type="button"
                  className={`finding-item ${selectedFindingId === f.finding_id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedFindingId(f.finding_id);
                    setDividerPct(15);
                  }}
                >
                  <div className="row-between">
                    <span style={{ fontWeight: 600 }}>
                      {f.category} · {f.severity}
                    </span>
                    <span className="t-small muted">{f.location}</span>
                  </div>
                  <div className="t-small muted">{f.explanation}</div>
                  {f.snippet && <pre className="mono code-box">{f.snippet}</pre>}
                </button>
              ))}
            </Panel>
          )}

          <p className="t-small muted" style={{ margin: 0 }}>
            {report.limits_statement}
          </p>
        </div>
      )}
    </div>
  );
}
