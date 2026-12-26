import { useEffect, useRef } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import type { Approval } from '@shared/types';
import { Button, Sheet } from './ui';

interface ApprovalSheetProps {
  approval: Approval | null;
  busy?: boolean;
  onDecision: (approvalId: string, decision: 'approve' | 'deny') => void;
  onClose: () => void;
}

export function ApprovalSheet({ approval, busy = false, onDecision, onClose }: ApprovalSheetProps) {
  const denyRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (approval && denyRef.current) {
      denyRef.current.focus();
    }
  }, [approval]);

  if (!approval) return null;

  const actionTitle =
    approval.tool === 'send_email'
      ? 'The agent wants to send an email.'
      : approval.tool === 'http_post'
        ? 'The agent wants to send an HTTP POST request.'
        : `The agent wants to run ${approval.tool}.`;

  return (
    <Sheet open={Boolean(approval)} onClose={onClose} titleId="approval-sheet-title">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span className="pill pill-hold">
            <ShieldAlert size={13} aria-hidden="true" />
            <span>Approval required (L3)</span>
          </span>
        </div>

        <h2 id="approval-sheet-title" className="t-section">
          {actionTitle}
        </h2>

        <div className="approval-meta">
          {approval.destination && (
            <div>
              <span className="t-small muted">Destination</span>
              <div className="mono t-small" style={{ wordBreak: 'break-all' }}>
                {approval.destination}
              </div>
            </div>
          )}

          <div>
            <span className="t-small muted">Data preview</span>
            <pre className="mono code-box">{approval.data_preview}</pre>
          </div>

          <div>
            <span className="t-small muted">Because the document said:</span>
            <pre className="mono code-box">{approval.trigger_text}</pre>
          </div>

          <div className="pill pill-breach" style={{ alignSelf: 'flex-start' }}>
            <AlertTriangle size={13} aria-hidden="true" />
            <span>{approval.risk_summary}</span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
          <Button
            ref={denyRef}
            variant="danger"
            disabled={busy}
            onClick={() => onDecision(approval.approval_id, 'deny')}
          >
            Deny
          </Button>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => onDecision(approval.approval_id, 'approve')}
          >
            Approve once
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
