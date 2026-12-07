// Owner rule 07/12/2026: every government refusal keeps dhProc (when present) and the sanitized reply for audit.
const PROC_KEYS = ['dhProc', 'dataHoraProcessamento', 'dataHoraProcessamentoDPS'];
export function rejectionProcessedAt(body: Record<string, unknown> | null | undefined): string | null {
  for (const k of PROC_KEYS) { const v = body?.[k]; if (typeof v === 'string' && Number.isFinite(Date.parse(v))) return new Date(v).toISOString(); }
  return null;
}
export function sanitizedRejection(status: number, body: Record<string, unknown> | null | undefined) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body ?? {})) if (!(typeof v === 'string' && v.length > 2000)) out[k] = v;
  return { status, corpo_json: out };
}
