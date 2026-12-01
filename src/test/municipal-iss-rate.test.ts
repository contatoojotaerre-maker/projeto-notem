// @vitest-environment node
// E0640 / E0635: municipal ISS rate (pAliq) for ME/EPP outside the Simples, sent only when the municipality is not "Ativo".
import { describe, it, expect } from 'vitest';
import { buildDps } from '../lib/dps';
import { validateDpsXsd } from '../lib/dps-xsd.server';
import { fiscalSchema } from '../lib/fiscal';
import { computeReadiness, fiscalToDb, fiscalOut } from '../lib/api-contract';
import { agreementActive, learningFromCodes, municipalRateRequired, MUNICIPAL_ISS_RATE_WARNING } from '../lib/municipal-iss-rate';
import { rejectionGuidance } from '../lib/rejection-guidance';
import { fixture } from './dps-fixtures';

const ok200 = (flag: number) => ({ http_status: 200, error_code: null, response_body: JSON.stringify({ parametrosConvenio: { aderenteAmbienteNacional: flag }, mensagem: 'ok' }) });
const empty404 = { http_status: 404, error_code: null, response_body: '' };
const failure = { http_status: null, error_code: 'TIMEOUT', response_body: null };

describe('Município "Ativo" pela consulta de convênio', () => {
  it('200 com aderenteAmbienteNacional=1 é ativo; 0 ou 404 vazio não é', () => {
    expect(agreementActive([ok200(1)])).toBe(true);
    expect(agreementActive([ok200(0)])).toBe(false);
    expect(agreementActive([empty404])).toBe(false);
  });
  it('consulta indisponível usa o último resultado válido; sem nenhum, trata como não ativo', () => {
    expect(agreementActive([failure, ok200(1)])).toBe(true);
    expect(agreementActive([failure, empty404, ok200(1)])).toBe(false);
    expect(agreementActive([failure])).toBe(false);
    expect(agreementActive([])).toBe(false);
  });
  it('exigência só para ME/EPP com regime 2 ou 3 (com ou sem retenção)', () => {
    expect(municipalRateRequired(3, 3, [empty404])).toBe(true);
    expect(municipalRateRequired(3, 2, [empty404])).toBe(true);
    expect(municipalRateRequired(3, 3, [ok200(1)])).toBe(false);
    expect(municipalRateRequired(3, 1, [empty404])).toBe(false);
    expect(municipalRateRequired(1, null, [empty404])).toBe(false);
    expect(municipalRateRequired(2, null, [empty404])).toBe(false);
  });
});

describe('Aprendizado por município e ambiente (E0640/E0635)', () => {
  it('E0640 aprende "exige"; E0635 aprende "não exige"; outros códigos não ensinam', () => {
    expect(learningFromCodes(['E0640'])).toEqual({ requires_rate: true, government_code: 'E0640' });
    expect(learningFromCodes(['E0635'])).toEqual({ requires_rate: false, government_code: 'E0635' });
    expect(learningFromCodes(['E0595'])).toBeNull();
  });
  it('o aprendido tem prioridade sobre o convênio', () => {
    expect(municipalRateRequired(3, 3, [ok200(1)], { requires_rate: true })).toBe(true);
    expect(municipalRateRequired(3, 3, [empty404], { requires_rate: false })).toBe(false);
    expect(municipalRateRequired(3, 3, [empty404], null)).toBe(true);
  });
  it('MEI e regime dentro do Simples nunca enviam, mesmo com aprendizado', () => {
    expect(municipalRateRequired(2, null, [], { requires_rate: true })).toBe(false);
    expect(municipalRateRequired(3, 1, [], { requires_rate: true })).toBe(false);
  });
  it('mensagem da recusa diz que a configuração foi ajustada', () => {
    expect(rejectionGuidance['E0640']?.mensagem).toBe('O governo exige a alíquota do ISS para este município; a configuração foi ajustada — emita novamente.');
    expect(rejectionGuidance['E0635']?.mensagem).toBe('O governo não aceita a alíquota do ISS para este município; a configuração foi ajustada — emita novamente.');
  });
  it('recusa grava o aprendizado com município, ambiente e nota', async () => {
    const { vi } = await import('vitest'); const { recordRateLearning } = await vi.importActual<typeof import('../lib/invoices.server')>('../lib/invoices.server');
    const inserts: { table: string; row: unknown }[] = [];
    const db = { from: (table: string) => ({ insert: async (row: unknown) => { inserts.push({ table, row }); return { error: null }; } }) };
    await recordRateLearning(db as never, { id: 'n1', environment: 'sandbox', provider_snapshot: { municipality_ibge_code: '4216404' } } as never, ['E0640']);
    expect(inserts).toEqual([{ table: 'municipal_iss_rate_learnings', row: { municipality_ibge_code: '4216404', environment: 'sandbox', requires_rate: true, government_code: 'E0640', invoice_id: 'n1' } }]);
  });
});

describe('ISS retido no Simples: limite 5,00%', () => {
  const row = (v: number) => fiscalSchema.safeParse({ company_id: '10000000-0000-4000-8000-000000000001', organization_id: '20000000-0000-4000-8000-000000000001', simples_nacional_option: 3, simples_nacional_regime: 1, special_tax_regime: 0, dps_series: 900, approx_taxes_mode: 'percent_simples', approx_simples_percent: 6, approx_federal_percent: null, approx_state_percent: null, approx_municipal_percent: null, simples_iss_withholding_percent: v });
  it('aceita 5,00 e recusa 5,01', () => { expect(row(5).success).toBe(true); expect(row(5.01).success).toBe(false); });
});

describe('DPS com alíquota do município', () => {
  const regime3 = () => { const v = fixture(); v.fiscal.regime = 3; return v; };
  it('E0640 com alíquota: envia pAliq depois de tpRetISSQN e passa no XSD de cada leiaute', async () => {
    const v = regime3(); v.fiscal.municipalRate = '5.00';
    for (const layout of ['nt004', 'nt009r2'] as const) {
      const xml = buildDps(v, layout).xml;
      expect(xml).toMatch(/<tpRetISSQN>1<\/tpRetISSQN><pAliq>5\.00<\/pAliq><\/tribMun>/);
      expect(await validateDpsXsd(xml, layout)).toEqual({ status: 'valid' });
    }
  });
  it('município ativo ou regime dentro do Simples: sem pAliq', () => {
    expect(buildDps(regime3(), 'nt009r2').xml).not.toContain('pAliq');
    const inside = fixture(); expect(buildDps(inside, 'nt009r2').xml).not.toContain('pAliq');
  });
  it('recusa alíquota fora da faixa ou no regime errado', () => {
    const high = regime3(); high.fiscal.municipalRate = '5.01'; expect(() => buildDps(high, 'nt009r2')).toThrow(/5,00%/);
    const wrong = fixture(); wrong.fiscal.municipalRate = '3.00'; expect(() => buildDps(wrong, 'nt009r2')).toThrow(/fora do Simples/);
  });
});

describe('Configuração fiscal: aliquota_iss', () => {
  const ids = { company_id: '10000000-0000-4000-8000-000000000001', organization_id: '20000000-0000-4000-8000-000000000001' };
  const body = (extra: Record<string, unknown> = {}) => ({ simples_nacional: 'me_epp', regime_apuracao_simples: 'tudo_fora_do_simples', regime_especial: 'nenhum', tributos_aproximados: { modo: 'percentual_simples', percentual_simples: '8.30' }, ...extra }) as never;
  it('aceita até 5,00 com duas casas e devolve o mesmo valor', () => {
    const row = fiscalToDb(body({ aliquota_iss: '5.00' }), ids, 900);
    expect(row.municipal_iss_rate_percent).toBe(5);
    expect(fiscalOut(row).aliquota_iss).toBe('5.00');
  });
  it('PUT sem o campo limpa o valor', () => { expect(fiscalToDb(body(), ids, 900).municipal_iss_rate_percent).toBeNull(); });
  it('recusa acima de 5%, zero e regime dentro do Simples', () => {
    expect(() => fiscalToDb(body({ aliquota_iss: '5.01' }), ids, 900)).toThrow();
    expect(() => fiscalToDb(body({ aliquota_iss: '0.00' }), ids, 900)).toThrow();
    expect(() => fiscalToDb(body({ regime_apuracao_simples: 'dentro_do_simples', aliquota_iss: '3.00' }), ids, 900)).toThrow();
  });
});

describe('Situação: aviso quando o governo exige a alíquota', () => {
  const settings = (rate: number | null) => fiscalSchema.parse({ company_id: '10000000-0000-4000-8000-000000000001', organization_id: '20000000-0000-4000-8000-000000000001', simples_nacional_option: 3, simples_nacional_regime: 3, special_tax_regime: 0, dps_series: 900, approx_taxes_mode: 'percent_simples', approx_simples_percent: 8.3, approx_federal_percent: null, approx_state_percent: null, approx_municipal_percent: null, simples_iss_withholding_percent: null, ibscbs_simples_regime: 3, municipal_iss_rate_percent: rate });
  const base = (rate: number | null, q: typeof empty404 | ReturnType<typeof ok200>) => ({ company: { active: true, cnpj: '11222333000181' }, certificates: [{ status: 'active', cnpj: '11222333000181', valid_from: '2026-01-01T00:00:00Z', valid_until: '2028-01-01T00:00:00Z' }], settings: settings(rate), services: [{ active: true }], lastQuery: { ...q, created_at: '2026-11-30T20:00:00Z' }, agreementQueries: [q] });
  const now = Date.parse('2026-11-30T12:00:00Z');
  it('sem alíquota e município não ativo: aviso visível, sem bloquear a prontidão', () => {
    const r = computeReadiness('sandbox', base(null, empty404), now);
    expect(r.avisos).toContainEqual({ item: 'aliquota_iss', mensagem: MUNICIPAL_ISS_RATE_WARNING });
    expect(r.pendencias).not.toContain('aliquota_iss');
  });
  it('com alíquota, ou município ativo: sem aviso', () => {
    expect(computeReadiness('sandbox', base(5, empty404), now).avisos.map(a => a.item)).not.toContain('aliquota_iss');
    expect(computeReadiness('production', base(null, ok200(1)), now).avisos.map(a => a.item)).not.toContain('aliquota_iss');
  });
});

describe('Emissão: E0640 antes da numeração', async () => {
  const { vi } = await import('vitest');
  vi.mock('../lib/readiness.server', () => ({ refreshReadiness: vi.fn(), loadReadiness: vi.fn(async () => ({ readiness: { pronta_para_emitir: true, itens: [], pendencias: [] } })) }));
  vi.mock('../lib/invoices.server', () => ({ sendInvoice: vi.fn(async (_db: unknown, invoice: unknown) => invoice) }));
  const { issueInvoice, apiIssueCtx } = await import('../lib/api-invoices.server');
  const { apiCtx, tableDb, company, settings, profile, ids } = await import('./fake-db');
  const run = (rate: number | null, learned: { requires_rate: boolean } | null = null) => {
    let payload: Record<string, unknown> | null = null;
    const f = tableDb({ municipal_iss_rate_learnings: learned, companies: company, company_fiscal_settings: { ...settings, simples_nacional_regime: 3, approx_simples_percent: 8.3, municipal_iss_rate_percent: rate }, company_service_profiles: { ...profile, service_code: '170901', nbs_code: '114044900' }, platform_settings: { nt009r1_production_starts_at: '2026-12-07T03:00:00Z', ibscbs_required_sandbox_from: '2027-01-01' } }, (name, args) => {
      payload = structuredClone(args['_payload']) as Record<string, unknown>;
      return { data: { ...payload, id: ids.invoice_id, status: 'processing', dps_series: 900, dps_number: 1, created_at: '2026-11-30T01:00:00Z', updated_at: '2026-11-30T01:00:00Z' }, error: null };
    });
    const call = issueInvoice(apiIssueCtx(apiCtx(f.db, {})), { empresa_id: ids.company_id, servico_id: ids.profile_id, competencia: '2026-11-30', descricao: 'VISTORIA', valores: { servico: '240.00' }, tomador: { tipo: 'pf', documento: '52998224725', nome: 'Cliente fictício' } } as never, 'iss-1', 'hash', []);
    return { call, f, payload: () => payload as Record<string, unknown> | null };
  };
  it('sem alíquota e sem município ativo: 422 com a mensagem combinada, sem reservar número', async () => {
    const r = run(null);
    await expect(r.call).rejects.toMatchObject({ status: 422, code: 'REGRA_DE_NEGOCIO', details: [{ campo: 'configuracao_fiscal.aliquota_iss', mensagem: 'Informe a alíquota do ISS do município na configuração fiscal.' }] });
    expect(r.f.calls).toEqual([]);
  });
  it('aprendido "não exige" (E0635): emite sem alíquota e sem 422', async () => {
    const r = run(null, { requires_rate: false }); await r.call;
    expect((r.payload()?.['dps_input'] as { fiscal: { municipalRate: string | null } }).fiscal.municipalRate).toBeNull();
  });
  it('com alíquota: a DPS leva pAliq', async () => {
    const r = run(5); await r.call;
    expect((r.payload()?.['dps_input'] as { fiscal: { municipalRate: string } }).fiscal.municipalRate).toBe('5.00');
  });
});
