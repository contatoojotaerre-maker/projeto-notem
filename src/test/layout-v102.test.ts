// @vitest-environment node
// Version 1.02 of the layout (official XSD package of 08/12/2026) side by side with 1.01, switchable per environment
// by an audited date; notes keep the version they were issued in, so switching back never loses a note.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { PDFDocument } from 'pdf-lib';
import { buildDps } from '../lib/dps';
import { chooseDpsLayout, convertDpsLayout, detectDpsLayout, dpsLayoutInNfse, dpsXmlVersion } from '../lib/dps-layout';
import { validateDpsXsd, validateEventXsdV102 } from '../lib/dps-xsd.server';
import { buildFiscalEvent } from '../lib/fiscal-events';
import { readNfse, readEvent } from '../lib/adn-xml';
import { parseDanfse } from '../lib/danfse';
import { generateDanfse } from '../lib/danfse.server';
import { adnLayoutSignals } from '../lib/layout-signals.server';
import { examples, fixture } from './dps-fixtures';
import { eventFixture } from './fiscal-event-fixtures';

const ZIP = 'docs/referencias/esquemas/esquemas-xsd-v1.02-20261208.zip';
const REAL = readFileSync('src/test/fixtures/nfse-1.02-exemplo-anonimizado.xml', 'utf8');
const REAL_KEY = '52087072211222333000181000000000021526127000006QM8';

describe('Esquemas oficiais 1.02', () => {
  it('pacote guardado é o publicado em 08/12/2026 (SHA-256 oficial) e as cópias do código são idênticas', () => {
    expect(createHash('sha256').update(readFileSync(ZIP)).digest('hex')).toBe('1674752917cda3f7d7ba318c4550e2dd9a1c5af93009680f24f42616db4529e3');
    for (const f of ['DPS_v1.02.xsd', 'NFSe_v1.02.xsd', 'evento_v1.02.xsd', 'pedRegEvento_v1.02.xsd', 'tiposCnc_v1.02.xsd', 'CNC_v1.00.xsd', 'tiposComplexos_v1.02.xsd', 'tiposEventos_v1.02.xsd', 'tiposSimples_v1.02.xsd', 'xmldsig-core-schema.xsd'])
      expect(readFileSync(`src/lib/xsd/schemas/nt009v102/${f}`)).toEqual(execFileSync('unzip', ['-p', ZIP, `1.02/${f}`]));
  });
  it('o esquema 1.02 aceita só versao="1.02" (TVerNFSe)', () => {
    expect(readFileSync('src/lib/xsd/schemas/nt009v102/tiposSimples_v1.02.xsd', 'utf8')).toMatch(/name="TVerNFSe">[\s\S]{0,300}?<xs:pattern value="1\\\.02"\/>/);
  });
});

describe('DPS 1.02', () => {
  it('todos os exemplos montados na 1.02 passam no XSD de 08/12/2026', async () => {
    for (const v of [...Object.values(examples()), { ...fixture(), series: 900 }]) {
      const xml = buildDps(v, 'nt009v102').xml;
      expect(dpsXmlVersion(xml)).toBe('1.02'); expect(detectDpsLayout(xml)).toBe('nt009v102');
      expect(await validateDpsXsd(xml, 'nt009v102')).toEqual({ status: 'valid' });
    }
  });
  it('a DPS 1.01 do release 2 é recusada pelo esquema 1.02 e a 1.02 pelo esquema do release 2', async () => {
    const r2 = buildDps(fixture(), 'nt009r2').xml, v102 = buildDps(fixture(), 'nt009v102').xml;
    expect((await validateDpsXsd(r2, 'nt009v102')).status).toBe('invalid');
    expect((await validateDpsXsd(v102, 'nt009r2')).status).toBe('invalid');
    // Same structure: only the version attribute differs.
    expect(v102.replace('versao="1.02"', 'versao="1.01"')).toBe(r2);
  });
});

describe('Nota real 1.02 de 14/12/2026 (anonimizada; só leitura e DANFSe)', () => {
  it('sincronização/recebidas leem chave, número e DPS', () => {
    const n = readNfse(REAL)!;
    expect(n).not.toBeNull();
    expect(n.access_key).toBe(REAL_KEY); expect(n.nfse_number).toBe('215');
    expect(n.dps_series).toBe('70000'); expect(n.dps_number).toBe('216');
  });
  it('é reconhecida como leiaute 1.02 e gera sinal de leiaute no ADN de produção', () => {
    expect(dpsLayoutInNfse(REAL)).toBe('nt009v102');
    expect(adnLayoutSignals('production', [{ nfse: { access_key: REAL_KEY, xml: REAL } }])).toEqual([{ kind: 'adn_nt009', reference: REAL_KEY, layout: 'nt009v102' }]);
  });
  it('DANFSe: leitura e PDF de uma página', async () => {
    const d = parseDanfse(REAL) as Record<string, unknown>;
    expect(String(d['nNFSe'])).toBe('215');
    const pdf = await PDFDocument.load(await generateDanfse(REAL, 'authorized'));
    expect(pdf.getPageCount()).toBe(1);
  });
});

describe('Cancelamento 1.02', () => {
  const cancel = (version?: '1.01' | '1.02') => buildFiscalEvent({ ...eventFixture('101101'), accessKey: REAL_KEY, authorCnpj: '11222333000181', ...(version ? { version } : {}) });
  it('pedRegEvento 1.02 passa no XSD oficial; o 1.01 é recusado por ele', async () => {
    const v102 = cancel('1.02').xml;
    expect(v102).toContain('<pedRegEvento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02">');
    expect(await validateEventXsdV102(v102)).toEqual({ status: 'valid' });
    expect((await validateEventXsdV102(cancel('1.01').xml)).status).toBe('invalid');
  });
  it('sem versão informada continua 1.01 (comportamento atual)', () => {
    expect(cancel().xml).toContain('versao="1.01"');
  });
  it('evento 1.02 devolvido pelo governo é lido', () => {
    const ev = `<evento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02"><infEvento Id="EVT${REAL_KEY}101101001">${cancel('1.02').xml.replace(/^<\?xml[^>]*\?>/, '')}</infEvento></evento>`;
    const r = readEvent(ev, { access_key: REAL_KEY, type: '101101', sequence: 1 });
    expect(r).toMatchObject({ access_key: REAL_KEY, code: '101101', sequence: 1, reason_code: '1' });
  });
});

describe('Troca por data em cada ambiente', () => {
  const T = Date.parse('2026-12-20T12:00:00Z'), start = '2026-12-18T03:00:00.000Z', prodNt009 = '2027-12-31T03:00:00.000Z';
  it('desligada (vazio): homologação release 2 (1.01) e produção nt004 (1.01), como hoje', () => {
    expect(chooseDpsLayout('sandbox', T, prodNt009, null, null)).toBe('nt009r2');
    expect(chooseDpsLayout('production', T, prodNt009, null, null)).toBe('nt004');
  });
  it('homologação liga a 1.02 na data; produção não muda', () => {
    expect(chooseDpsLayout('sandbox', Date.parse(start) - 1, prodNt009, null, start)).toBe('nt009r2');
    expect(chooseDpsLayout('sandbox', Date.parse(start), prodNt009, null, start)).toBe('nt009v102');
    expect(chooseDpsLayout('production', T, prodNt009, null, null)).toBe('nt004');
  });
  it('produção liga a 1.02 na própria data, mesmo antes do início do release 2 configurado', () => {
    expect(chooseDpsLayout('production', T, prodNt009, null, start)).toBe('nt009v102');
  });
  it('limpar a data volta para 1.01', () => {
    expect(chooseDpsLayout('production', T, prodNt009, null, '')).toBe('nt004');
  });
});

describe('Ida e volta 1.01 → 1.02 → 1.01', () => {
  it('conversões preservam número, Id e valores e voltam idênticas', () => {
    for (const from of ['nt004', 'nt009r2'] as const) {
      const v = { ...fixture(), series: 900, number: '37' } as Parameters<typeof buildDps>[0];
      const original = buildDps(v, from).xml;
      const up = convertDpsLayout(original, 'nt009v102');
      expect(up).toBe(buildDps(v, 'nt009v102').xml);
      expect(convertDpsLayout(up, from)).toBe(original);
    }
  });
  it('sequência por data: cada nota guarda a sua versão e eventos seguem a versão da nota, não a data atual', async () => {
    const v102Start = '2026-12-18T03:00:00.000Z';
    const at = (iso: string, v102: string | null) => chooseDpsLayout('sandbox', Date.parse(iso), null, null, v102);
    const notes = [
      { n: 1, layout: at('2026-12-17T12:00:00Z', v102Start) },
      { n: 2, layout: at('2026-12-18T12:00:00Z', v102Start) },
      { n: 3, layout: at('2026-12-19T12:00:00Z', null) }, // admin cleared the date: back to 1.01
    ].map(x => ({ ...x, xml: buildDps({ ...fixture(), series: 900, number: String(x.n) } as Parameters<typeof buildDps>[0], x.layout).xml }));
    expect(notes.map(x => dpsXmlVersion(x.xml))).toEqual(['1.01', '1.02', '1.01']);
    // Numbering is independent of the version: 1, 2, 3 without gaps or repetition.
    expect(notes.map(x => /<nDPS>(\d+)<\/nDPS>/.exec(x.xml)![1])).toEqual(['1', '2', '3']);
    for (const x of notes) expect(await validateDpsXsd(x.xml, x.layout)).toEqual({ status: 'valid' });
    // After switching back, the 1.02 note still gets a 1.02 cancellation (its own endpoint).
    const ev = buildFiscalEvent({ ...eventFixture('101101'), accessKey: REAL_KEY, authorCnpj: '11222333000181', version: dpsXmlVersion(notes[1]!.xml) });
    expect(await validateEventXsdV102(ev.xml)).toEqual({ status: 'valid' });
  });
});

// Activation needs transmissor v6 (versao_leiaute); switching off never depends on it.
const ping = vi.fn(async () => ({ ok: true, ms: 10, version: '5' as string | null }));
vi.mock('../lib/transmissor.server', async (orig) => ({ ...(await orig<object>()), pingTransmissor: () => ping() }));
const adminRpc = vi.fn(async () => ({ data: {}, error: null }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc: (...a: unknown[]) => (adminRpc as (...x: unknown[]) => unknown)(...a) } }));
const session = { rpc: vi.fn(async () => ({ data: true, error: null })) } as never;
const USER = '30000000-0000-4000-8000-000000000001';
describe('Ligar a 1.02 exige transmissor v6', () => {
  beforeEach(() => { adminRpc.mockClear(); ping.mockClear(); });
  it.each(['v102_sandbox_starts_at', 'v102_production_starts_at', 'adn_v102_production_from'] as const)('%s: transmissor 5 ou desconhecido recusa sem gravar', async (setting) => {
    const { changeFiscalSetting, TRANSMISSOR_V102_MESSAGE } = await import('../lib/platform-settings-admin.server');
    for (const version of ['5', null]) {
      ping.mockResolvedValueOnce({ ok: version !== null, ms: 1, version });
      expect(await changeFiscalSetting(session, USER, setting, '2026-12-18T00:00:00-03:00')).toEqual({ ok: false, mensagem: TRANSMISSOR_V102_MESSAGE });
    }
    expect(adminRpc).not.toHaveBeenCalled();
  });
  it('transmissor 6 permite ligar; desligar não consulta o transmissor', async () => {
    const { changeFiscalSetting } = await import('../lib/platform-settings-admin.server');
    ping.mockResolvedValueOnce({ ok: true, ms: 1, version: '6' });
    expect((await changeFiscalSetting(session, USER, 'v102_sandbox_starts_at', '2026-12-18T00:00:00-03:00')).ok).toBe(true);
    expect(adminRpc).toHaveBeenCalledWith('set_fiscal_platform_setting', { _setting: 'v102_sandbox_starts_at', _value: '2026-12-18T03:00:00.000Z', _actor: USER });
    ping.mockClear();
    expect((await changeFiscalSetting(session, USER, 'v102_sandbox_starts_at', '')).ok).toBe(true);
    expect(ping).not.toHaveBeenCalled();
  });
  it('lê a versão principal do transmissor', async () => {
    const { transmissorMajor } = await import('../lib/platform-settings-admin.server');
    expect([transmissorMajor('6'), transmissorMajor('6.1'), transmissorMajor('v7'), transmissorMajor('5'), transmissorMajor(null), transmissorMajor('x')]).toEqual([6, 6, 7, 5, null, null]);
  });
});
