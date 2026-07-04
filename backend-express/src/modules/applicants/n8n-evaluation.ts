import { ApplicantStatus } from './applicants.model';

export interface N8nEvaluationPayload {
  applicantId?: string;
  applicantEmail?: string;
  applicantName?: string;
  jobId?: string;
  aiScore?: number;
  status?: string;
  decision?: string;
  reason?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseScore(value: unknown): number | undefined {
  if (typeof value === 'number' && value >= 0 && value <= 100) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 100) {
      return parsed;
    }
  }
  return undefined;
}

export function mapDecisionToStatus(decision?: string, status?: string): ApplicantStatus | undefined {
  const value = (decision ?? status ?? '').toLowerCase().trim();

  if (value === 'matched' || value === 'accept' || value === 'accepted' || value === 'hire') {
    return 'matched';
  }
  if (value === 'rejected' || value === 'reject' || value === 'declined') {
    return 'rejected';
  }
  if (value === 'reviewing' || value === 'review') {
    return 'reviewing';
  }
  if (value === 'applied') {
    return 'applied';
  }

  return undefined;
}

export function normalizeN8nEvaluations(body: unknown): N8nEvaluationPayload[] {
  if (Array.isArray(body)) {
    return body.filter(isRecord) as N8nEvaluationPayload[];
  }
  if (isRecord(body)) {
    return [body as N8nEvaluationPayload];
  }
  return [];
}

export function extractEvaluationUpdate(payload: N8nEvaluationPayload): {
  status?: ApplicantStatus;
  aiScore?: number;
  aiReason?: string;
} {
  const status = mapDecisionToStatus(payload.decision, payload.status);
  const aiScore = parseScore(payload.aiScore);
  const aiReason = typeof payload.reason === 'string' ? payload.reason.trim() : undefined;

  return { status, aiScore, aiReason };
}
