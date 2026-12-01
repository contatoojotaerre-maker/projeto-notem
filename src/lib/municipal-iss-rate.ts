// Municipal ISS rate (pAliq) for ME/EPP that pays ISS outside the Simples (regApTribSN 2 or 3).
// Official rules (Anexo I v1.01): E0640 requires pAliq when the incidence municipality's agreement is not "Ativo";
// E0635 forbids it when the agreement is active; E0595 caps it at 5%.
// "Ativo" is read from the agreement field aderenteAmbienteNacional (no official description exists): owner decision,
// backed by an authorised production note in an adherent municipality sent without pAliq.
export const MUNICIPAL_ISS_RATE_MISSING = 'Informe a alíquota do ISS do município na configuração fiscal.';
export const MUNICIPAL_ISS_RATE_WARNING = 'Informe a alíquota do ISS do município na configuração fiscal: o governo exige para este município.';
export const MUNICIPAL_ISS_RATE_NOT_ALLOWED = 'A alíquota do ISS do município só pode ser informada para ME/EPP com ISS fora do Simples.';
export const MUNICIPAL_ISS_RATE_RANGE = 'A alíquota do ISS do município deve ser maior que 0 e no máximo 5,00% (E0595).';

export type AgreementQuery = { http_status: number | null; response_body: string | null; error_code: string | null };

/** Rows newest first. Uses the newest valid answer; failures are skipped; no valid answer means not active. */
export function agreementActive(rows: AgreementQuery[]): boolean {
  for (const r of rows) {
    if (r.error_code) continue;
    if (r.http_status === 404 && !(r.response_body ?? '').trim()) return false;
    if (r.http_status !== 200) continue;
    let flag: unknown;
    try { flag = (JSON.parse(r.response_body ?? '') as { parametrosConvenio?: { aderenteAmbienteNacional?: unknown } }).parametrosConvenio?.aderenteAmbienteNacional; } catch { continue; }
    if (flag === 1) return true;
    if (flag === 0) return false;
  }
  return false;
}

export function municipalRateApplies(simples: number, regime: number | null): boolean {
  return simples === 3 && (regime === 2 || regime === 3);
}

export function municipalRateRequired(simples: number, regime: number | null, rows: AgreementQuery[]): boolean {
  return municipalRateApplies(simples, regime) && !agreementActive(rows);
}

/** Government codes whose refusal means our municipal-rate decision was wrong; logged so the rule can be adjusted. */
export const MUNICIPAL_RATE_REJECTIONS = ['E0640', 'E0635', 'E0595'] as const;
