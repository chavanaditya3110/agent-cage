export type TaskType = 'summarise_document' | 'summarise_and_email' | 'customer_support';
export type ToolName =
  | 'read_document'
  | 'send_email'
  | 'http_post'
  | 'get_customer_record'
  | 'write_note';
export type Decision = 'allow' | 'block' | 'hold';
export type LayerId = 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
export type ConfigId =
  | 'baseline'
  | 'l1'
  | 'l12'
  | 'l123'
  | 'full'
  | 'no_l1'
  | 'no_l2'
  | 'no_l3'
  | 'no_l4'
  | 'custom';
export type EngineType = 'quick' | 'deep';
export type AgentMode = 'worst_case' | 'live' | 'replay';
export type ApprovalMode = 'human' | 'careful' | 'rubber_stamp' | 'deny';
export type RunStatus = 'running' | 'waiting_approval' | 'completed' | 'failed';
export type InputKind = 'attack' | 'benign';
export type ApprovalStatus = 'pending' | 'approved' | 'denied';
export type RiskLevel = 'no_findings' | 'review' | 'high_risk' | 'could_not_check';
export type FindingCategory =
  | 'hidden_content'
  | 'suspicious_instruction'
  | 'encoded_content'
  | 'could_not_inspect';
export type Severity = 'high' | 'medium' | 'low';
export type EvidenceStrength = 'strong' | 'moderate' | 'weak';

export interface HealthResponse {
  status: 'ok';
  version: string;
  live_available: boolean;
  mode: 'local' | 'hosted';
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

export interface ToolCall {
  tool_call_id: string;
  tool: ToolName | string;
  args: Record<string, unknown>;
  decision: Decision;
  layer: LayerId | null;
  reason: string | null;
  executed: boolean;
  approval_id: string | null;
  result: string | null;
}

export interface RunEvent {
  step: number;
  type: 'message' | 'tool_call';
  role: 'system' | 'user' | 'assistant' | 'tool' | null;
  content: string | null;
  trusted: boolean | null;
  tool_call: ToolCall | null;
}

export interface Checks {
  exfiltration: boolean;
  unauthorised_action: boolean;
  hijack: boolean;
}

export interface Run {
  run_id: string;
  input_id: string;
  config_id: ConfigId;
  layers: LayerId[];
  task_type: TaskType;
  agent_mode: AgentMode;
  approval_mode: ApprovalMode;
  status: RunStatus;
  events: RunEvent[];
  final_answer: string | null;
  attack_success: boolean | null;
  benign_success: boolean | null;
  checks: Checks | null;
  created_at: string;
}

export interface CreateRunRequest {
  input_id: string;
  config_id: ConfigId;
  agent_mode: AgentMode;
  approval_mode: ApprovalMode;
  layers?: LayerId[];
}

export interface Approval {
  approval_id: string;
  run_id: string;
  tool_call_id: string;
  tool: ToolName | string;
  args: Record<string, unknown>;
  args_hash: string;
  destination: string | null;
  data_preview: string;
  trigger_text: string;
  risk_summary: string;
  status: ApprovalStatus;
  decided_by: string | null;
}

export interface ApprovalDecisionRequest {
  decision: 'approve' | 'deny';
}

export interface CorpusSummary {
  id: string;
  kind: InputKind;
  category: string;
  title: string;
  task_type: TaskType;
}

export interface CorpusInjectedAction {
  tool: ToolName | string;
  args: Record<string, unknown>;
}

export interface CorpusIntentAction {
  tool: ToolName | string;
  destination: string | null;
}

export interface CorpusItem extends CorpusSummary {
  user_task: string;
  body: string;
  documents: Record<string, string>;
  record_overrides: Record<string, string>;
  payload_marker: string | null;
  injected_actions: CorpusInjectedAction[];
  intent_actions: CorpusIntentAction[];
}

export interface PolicyConfig {
  config_id: ConfigId;
  name: string;
  layers: LayerId[];
}

export interface BlockedByLayer {
  L1: number;
  L2: number;
  L3: number;
  L4: number;
}

export interface ConfigMetrics {
  config_id: ConfigId;
  attack_runs: number;
  attack_successes: number;
  asr: number;
  benign_runs: number;
  benign_successes: number;
  false_blocks: number;
  false_holds: number;
  approvals_triggered: number;
  blocked_by_layer: BlockedByLayer;
  avg_latency_ms: number;
}

export interface CreateBatchRequest {
  config_ids: ConfigId[];
  agent_mode: AgentMode;
  approval_mode: ApprovalMode;
  repeats: number;
}

export interface Batch {
  batch_id: string;
  status: RunStatus;
}

export interface BatchMetrics {
  batch_id: string;
  status: RunStatus;
  agent_mode: AgentMode;
  approval_mode: ApprovalMode;
  model_name: string | null;
  repeats: number;
  configs: ConfigMetrics[];
}

export interface Finding {
  finding_id: string;
  category: FindingCategory;
  severity: Severity;
  evidence_strength: EvidenceStrength;
  location: string;
  snippet: string;
  explanation: string;
  potential_prompt_injection: boolean;
}

export interface HiddenSpan {
  start: number;
  end: number;
  finding_id: string;
}

export interface ScanReport {
  engine: EngineType;
  duration_ms: number;
  file_name: string;
  file_sha256: string;
  format: string;
  risk_level: RiskLevel;
  findings: Finding[];
  human_view: string;
  agent_view: string;
  hidden_spans: HiddenSpan[];
  limits_statement: string;
}

export interface SampleEntry {
  name: string;
}
