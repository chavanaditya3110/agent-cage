import { quickScan } from '@shared/quickscan';
import type {
  ApiErrorPayload,
  Approval,
  Batch,
  BatchMetrics,
  CorpusItem,
  CorpusSummary,
  CreateBatchRequest,
  CreateRunRequest,
  HealthResponse,
  PolicyConfig,
  Run,
  SampleEntry,
  ScanReport,
} from '@shared/types';
import {
  mockCorpusItem,
  mockCorpusList,
  mockCreateBatch,
  mockCreateRun,
  mockDecideApproval,
  mockGetBatchMetrics,
  mockGetRun,
  mockGetSampleBytes,
  mockHealth,
  mockListApprovals,
  mockListSamples,
  mockPolicies,
  mockScanFile,
} from './mocks';

export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit, timeoutMs?: number): Promise<T> {
  const controller = new AbortController();
  const timer = timeoutMs ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) {
      let code = 'http_error';
      let message = `Request failed (${res.status})`;
      try {
        const body = (await res.json()) as ApiErrorPayload;
        if (body?.error?.code) code = body.error.code;
        if (body?.error?.message) message = body.error.message;
      } catch {
        // Keep generic message
      }
      throw new ApiError(code, message, res.status);
    }
    return (await res.json()) as T;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export async function getHealth(): Promise<HealthResponse> {
  if (USE_MOCKS) return mockHealth();
  return request<HealthResponse>('/api/health', undefined, 800);
}

export async function getCorpus(): Promise<{ items: CorpusSummary[] }> {
  if (USE_MOCKS) return mockCorpusList();
  return request<{ items: CorpusSummary[] }>('/api/corpus');
}

export async function getCorpusItem(inputId: string): Promise<CorpusItem> {
  if (USE_MOCKS) return mockCorpusItem(inputId);
  return request<CorpusItem>(`/api/corpus/${encodeURIComponent(inputId)}`);
}

export async function getPolicies(): Promise<{ items: PolicyConfig[] }> {
  if (USE_MOCKS) return mockPolicies();
  return request<{ items: PolicyConfig[] }>('/api/policies');
}

export async function createRun(payload: CreateRunRequest): Promise<Run> {
  if (USE_MOCKS) return mockCreateRun(payload);
  return request<Run>('/api/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function getRun(runId: string): Promise<Run> {
  if (USE_MOCKS) return mockGetRun(runId);
  return request<Run>(`/api/runs/${encodeURIComponent(runId)}`);
}

export async function createBatch(payload: CreateBatchRequest): Promise<Batch> {
  if (USE_MOCKS) return mockCreateBatch(payload);
  return request<Batch>('/api/batches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function getBatchMetrics(batchId: string): Promise<BatchMetrics> {
  if (USE_MOCKS) return mockGetBatchMetrics(batchId);
  return request<BatchMetrics>(`/api/batches/${encodeURIComponent(batchId)}/metrics`);
}

export async function listApprovals(status?: string): Promise<{ items: Approval[] }> {
  if (USE_MOCKS) return mockListApprovals(status);
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request<{ items: Approval[] }>(`/api/approvals${query}`);
}

export async function decideApproval(
  approvalId: string,
  decision: 'approve' | 'deny',
): Promise<Run> {
  if (USE_MOCKS) return mockDecideApproval(approvalId, decision);
  return request<Run>(`/api/approvals/${encodeURIComponent(approvalId)}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
  });
}

export async function scanFile(file: File): Promise<ScanReport> {
  if (USE_MOCKS) return mockScanFile(file);
  try {
    const form = new FormData();
    form.append('file', file);
    return await request<ScanReport>('/api/scan', {
      method: 'POST',
      body: form,
    });
  } catch {
    const text = await file.text();
    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'txt';
    return quickScan({ name: file.name, text, format: ext });
  }
}

export async function getSamples(): Promise<{ items: SampleEntry[] }> {
  if (USE_MOCKS) return mockListSamples();
  return request<{ items: SampleEntry[] }>('/api/samples');
}

export async function getSampleFile(name: string): Promise<File> {
  if (USE_MOCKS) return mockGetSampleBytes(name);
  const res = await fetch(`${API_BASE}/api/samples/${encodeURIComponent(name)}`);
  if (!res.ok) {
    throw new ApiError('sample_fetch_failed', `Failed to load sample ${name}`, res.status);
  }
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type || 'text/plain' });
}
