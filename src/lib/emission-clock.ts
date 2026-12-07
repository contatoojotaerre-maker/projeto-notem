// Owner rule 07/12/2026 (E0008): dhEmi = Brasília now − 3 min, never before 00:00:00 of the current
// Brasília day; the default competence is the real Brasília date. Brazil has no DST, so −03:00 is fixed.
export const EMISSION_MARGIN_MS = 3 * 60_000;
const BRT_MS = 3 * 3600_000;
const fmt = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, '-03:00');
export function emissionClock(nowMs: number = Date.now()): { emittedAt: string; competence: string } {
  const local = Math.floor((nowMs - BRT_MS) / 1000) * 1000; // Brasília wall clock expressed as UTC ms
  const dayStart = Math.floor(local / 86_400_000) * 86_400_000;
  return { emittedAt: fmt(Math.max(local - EMISSION_MARGIN_MS, dayStart)), competence: fmt(local).slice(0, 10) };
}
