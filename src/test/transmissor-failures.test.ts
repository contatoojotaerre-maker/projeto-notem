import { describe, expect, it, vi } from 'vitest';
import { postCertificate } from '../lib/api-companies.server';
import { defaultMessages, computeReadiness, type ReadinessInput } from '../lib/api-contract';
import { tableDb, apiCtx, company, settings, profile } from './fake-db';

class FakeTransmissorError extends Error { constructor(public code: string, public status?: number) { super(code); } }
const call = vi.fn();
vi.mock('../lib/transmissor.server', () => ({ callTransmissor: (...a: unknown[]) => call(...a), TransmissorError: FakeTransmissorError }));
const real = await vi.importActual<typeof import('../lib/transmissor.server')>('../lib/transmissor.server');

const UNAVAILABLE = 'O serviço de transmissão está temporariamente indisponível. Nada foi gravado; tente novamente em alguns instantes.';
const body = { arquivo_base64: btoa('pfx-de-teste'), senha: 'segredo-123' };
const certCtx = () => { const t = tableDb({ companies: company }); return { t, ctx: apiCtx(t.db, body, `/api/v1/empresas/${company.id}/certificado`, { id: company.id }) }; };

describe('Etapa B: envio de certificado com o transmissor fora', () => {
  for (const [label, err] of [
    ['rede/tempo esgotado', new FakeTransmissorError('INDISPONIVEL')],
    ['HTTP 500', new FakeTransmissorError('INDISPONIVEL', 500)],
    ['HTTP 503', new FakeTransmissorError('INDISPONIVEL', 503)],
    ['credencial 401/403', new FakeTransmissorError('CREDENCIAL', 403)],
    ['exceção inesperada', new Error('boom')],
  ] as const) {
    it(`${label} → 503 TRANSMISSAO_INDISPONIVEL e nada gravado`, async () => {
      call.mockReset().mockRejectedValue(err); const { t, ctx } = certCtx();
      const e = await postCertificate(ctx).then(() => null, x => x);
      expect(e).toMatchObject({ status: 503, code: 'TRANSMISSAO_INDISPONIVEL', userMessage: UNAVAILABLE, headers: { 'Retry-After': '30' } });
      expect(e.userMessage).not.toMatch(/notem|Idempotency/i);
      expect(t.calls.some(c => c.name === 'replace_company_certificate')).toBe(false);
      expect(t.inserts.map(i => i.table)).toEqual(['certificate_audit_events']);
      expect(JSON.stringify(t.inserts)).not.toContain(body.senha);
    });
  }
  it('recusas de regra continuam 422 com o código atual', async () => {
    call.mockReset().mockRejectedValue(new FakeTransmissorError('SENHA_OU_ARQUIVO_INVALIDO', 422)); const { ctx } = certCtx();
    const e = await postCertificate(ctx).then(() => null, x => x);
    expect(e).toMatchObject({ status: 422, code: 'CERTIFICADO_SENHA_OU_ARQUIVO_INVALIDO' });
  });
});

describe('Etapa B: mensagens públicas sem o nome da plataforma', () => {
  it('ERRO_INTERNO e TRANSMISSAO_INDISPONIVEL', () => {
    expect(defaultMessages['ERRO_INTERNO']).toBe('Falha interna. Tente novamente em instantes.');
    expect(defaultMessages['TRANSMISSAO_INDISPONIVEL']).toBe(UNAVAILABLE);
  });
});

describe('Etapa B: tempos limite', () => {
  it('emissão/eventos e consultas ficam exatamente como antes', () => {
    expect(real.transmissorTimeoutMs('/v1/nfse/emitir')).toBe(22_000);
    expect(real.transmissorTimeoutMs('/v1/nfse/evento')).toBe(22_000);
    for (const p of ['/v1/dps/consultar', '/v1/nfse/consultar', '/v1/nfse/evento/consultar'] as const) expect(real.transmissorTimeoutMs(p)).toBe(12_000);
    expect(real.transmissorTimeoutMs('/v1/adn/dfe')).toBe(30_000);
    expect(real.transmissorTimeoutMs('/v1/adn/eventos')).toBe(15_000);
  });
  it('novos: certificado 30 s, convênio 20 s', () => {
    expect(real.transmissorTimeoutMs('/v1/certificados/preparar')).toBe(30_000);
    expect(real.transmissorTimeoutMs('/v1/municipios/convenio')).toBe(20_000);
  });
  it('linha técnica tem rota, tipo, status e duração, sem dados', () => {
    expect(real.transmissorFailureLine('/v1/certificados/preparar', 'status', 503, 412)).toBe('TRANSMISSOR_FALHA rota=/v1/certificados/preparar tipo=status status=503 ms=412');
    expect(real.transmissorFailureLine('/v1/municipios/convenio', 'tempo', null, 20001)).toBe('TRANSMISSOR_FALHA rota=/v1/municipios/convenio tipo=tempo status=- ms=20001');
  });
});

describe('Etapa B: 404 vazio em produção', () => {
  const base: ReadinessInput = { company, certificates: [{ status: 'active', cnpj: company.cnpj, valid_from: '2026-01-01T00:00:00Z', valid_until: '2028-12-31T00:00:00Z' }], settings, services: [{ ...profile }], lastQuery: { created_at: '2026-11-30T14:32:23Z', http_status: 404, response_body: '', error_code: null } };
  it('mensagem clara e continua pendência', () => {
    const r = computeReadiness('production', base, Date.parse('2026-11-30T19:00:00Z'));
    expect(r.pendencias).toContain('municipio');
    expect(r.itens.find(i => i.item === 'municipio')?.mensagem).toBe('O governo não retornou os parâmetros de convênio deste município (HTTP 404). Confirme se o município aderiu à NFS-e Nacional.');
  });
});
