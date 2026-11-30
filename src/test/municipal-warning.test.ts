import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeReadiness, type ReadinessInput } from '../lib/api-contract';
import { agreementWarning } from '../lib/certificates';
import { buildAlerts } from '../lib/alerts';
import { createInvoice } from '../lib/api-invoices.server';
import { tableDb, apiCtx, company, settings, profile, ids } from './fake-db';

vi.mock('../lib/transmissor.server', () => ({ callTransmissor: vi.fn(), TransmissorError: class extends Error { constructor(public code: string) { super(code); } } }));
const now = Date.parse('2026-11-30T18:01:00Z');
const warning = 'Não foi possível confirmar os parâmetros de convênio deste município em homologação (HTTP 404). A resposta do governo não informa o motivo.';
const query = { created_at: '2026-11-30T14:32:23Z', http_status: 404, response_body: '', error_code: null };
const cert = { status: 'active', cnpj: company.cnpj, valid_from: '2026-01-01T00:00:00Z', valid_until: '2028-12-31T00:00:00Z' };
const service = { ...profile, simples_activity_code: '09' };
const base: ReadinessInput = { company, certificates: [cert], settings, services: [service], lastQuery: query };
afterEach(() => vi.useRealTimers());

describe('Plano B: apenas 404 vazio em homologação', () => {
  it('avisa sem confirmar convênio nem bloquear prontidão', () => {
    const r = computeReadiness('sandbox', base, now);
    expect(r.pronta_para_emitir).toBe(true);
    expect(r.pendencias).toEqual([]);
    expect(r.avisos).toContainEqual({ item: 'municipio', mensagem: warning });
    expect(r.itens.find(i => i.item === 'municipio')?.ok).toBe(false);
    expect(base.lastQuery).toEqual(query);
  });
  it('produção continua bloqueando e não recebe o aviso', () => {
    const r = computeReadiness('production', base, now);
    expect(r.pronta_para_emitir).toBe(false);
    expect(r.pendencias).toEqual(['municipio']);
    expect(r.avisos.some(a => a.item === 'municipio')).toBe(false);
  });
  for (const [item, change] of [
    ['empresa_ativa', { company: { ...company, active: false } }],
    ['certificado', { certificates: [] }],
    ['configuracao_fiscal', { settings: null }],
    ['servico_ativo', { services: [] }],
    ['classificacao_ibscbs', { services: [{ ...service, service_code: '010501', ibscbs_classification: null }], ibsCbsRequiredFrom: '2026-01-01' }],
  ] satisfies [string, Partial<ReadinessInput>][]) {
    it(`o aviso não dispensa ${item}`, () => {
      const r = computeReadiness('sandbox', { ...base, ...change }, now);
      expect(r.pronta_para_emitir).toBe(false);
      expect(r.pendencias).toContain(item);
      expect(r.pendencias).not.toContain('municipio');
      expect(r.avisos).toContainEqual({ item: 'municipio', mensagem: warning });
    });
  }
  for (const lastQuery of [null, { ...query, response_body: '{}' }, { ...query, response_body: '{"mensagem":"Convênio não ativo"}' }, ...[400, 401, 403, 500, 503].map(http_status => ({ ...query, http_status })), { ...query, error_code: 'CONEXAO' }, { ...query, http_status: null, error_code: 'TEMPO_ESGOTADO' }]) {
    it(`sem exceção para ${JSON.stringify(lastQuery)}`, () => {
      const r = computeReadiness('sandbox', { ...base, lastQuery }, now);
      expect(r.pronta_para_emitir).toBe(false);
      expect(r.pendencias).toContain('municipio');
      expect(r.avisos).not.toContainEqual({ item: 'municipio', mensagem: warning });
    });
  }
  it('200 continua verificado nos dois ambientes', () => {
    for (const env of ['sandbox', 'production'] as const) {
      const r = computeReadiness(env, { ...base, lastQuery: { ...query, http_status: 200, response_body: '{}' } }, now);
      expect(r.pronta_para_emitir).toBe(true);
      expect(r.itens.find(i => i.item === 'municipio')?.ok).toBe(true);
      expect(r.avisos.some(a => a.item === 'municipio')).toBe(false);
    }
  });
  it('null e espaço em branco representam corpo vazio; JSON null não', () => {
    expect(agreementWarning('sandbox', { ...query, response_body: null })).toBe(warning);
    expect(agreementWarning('sandbox', { ...query, response_body: ' \r\n ' })).toBe(warning);
    expect(agreementWarning('sandbox', { ...query, response_body: 'null' })).toBeNull();
  });
  it('alerta impeditivo mantém apenas as pendências reais', () => {
    const r = computeReadiness('sandbox', { ...base, settings: null }, now);
    const alerts = buildAlerts({ now, companies: [{ id: company.id, legal_name: 'Empresa fictícia', active: true, certificate: cert, readiness: r }], verifying: [], cancellations: [], syncErrors: [], webhooks: [] });
    const blocked = alerts.find(a => a.kind === 'empresa_sem_condicao');
    expect(blocked?.message).toContain('Configuração fiscal pendente');
    expect(blocked?.message).not.toContain('HTTP 404');
  });
});

function flowDb(lastQuery: ReadinessInput['lastQuery']) {
  const f = tableDb({ invoices: null, platform_settings: null, companies: { ...company, external_id: null }, company_fiscal_settings: settings, company_service_profiles: service }, name => name === 'create_invoice_request' ? { data: null, error: { message: 'IDEMPOTENCIA_CONFLITO' } } : { data: null, error: null });
  const lists: Record<string, unknown[]> = { company_certificates: [cert], company_service_profiles: [service], municipality_agreement_queries: lastQuery ? [lastQuery] : [] };
  const from = (f.db as { from: (t: string) => Record<string, unknown> }).from;
  (f.db as { from: unknown }).from = vi.fn((t: string) => { const b = from(t); if (lists[t]) b['then'] = (ok: (v: unknown) => unknown) => Promise.resolve({ data: lists[t], error: null }).then(ok); return b; });
  return f;
}
describe('pré-numeração da API com banco simulado', () => {
  const body = { empresa_id: ids.company_id, servico_id: ids.profile_id, valores: { servico: '150.00' }, tomador: { tipo: 'pf', documento: '52998224725', nome: 'Pessoa fictícia' } };
  it('homologação com 404 vazio chega à reserva simulada uma vez', async () => {
    vi.useFakeTimers({ now, toFake: ['Date'] });
    const f = flowDb(query);
    await expect(createInvoice(apiCtx(f.db, body))).rejects.toMatchObject({ status: 409, code: 'IDEMPOTENCIA_CONFLITO' });
    expect(f.calls.filter(c => c.name === 'create_invoice_request').length).toBe(1);
  });
  it('404 com corpo continua recusado antes de reservar', async () => {
    vi.useFakeTimers({ now, toFake: ['Date'] });
    const f = flowDb({ ...query, response_body: '{}' });
    await expect(createInvoice(apiCtx(f.db, body))).rejects.toMatchObject({ status: 422, code: 'EMPRESA_NAO_PRONTA', details: [{ campo: 'municipio' }] });
    expect(f.calls.some(c => c.name === 'create_invoice_request' || c.name === 'reserve_dps_number')).toBe(false);
  });
});