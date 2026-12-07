import { describe, it, expect } from 'vitest';
import { dpsLayoutInNfse } from '@/lib/dps-layout';
import { adnLayoutSignals, rejectionLayoutSignal } from '@/lib/layout-signals.server';
import { evaluateHealth, planAlerts, type HealthSnapshot } from '@/lib/health-policy';

// Minimal DPS skeletons: only the parts that tell the layouts apart (owner rule 07/12/2026).
const dps = (head: string, root = '') => `<DPS versao="1.01"><infDPS Id="DPS1"><tpAmb>1</tpAmb><tpEmit>1</tpEmit>${head}<cLocEmi>4216404</cLocEmi><prest/>${root}<serv><cServ/></serv></infDPS></DPS>`;
const OLD = dps('');
const R2 = dps('<finNFSe>0</finNFSe>', '<indDest>0</indDest>');
const nfse = (inner: string) => `<NFSe versao="1.01"><infNFSe Id="NFS1"><nNFSe>56</nNFSe>${inner}</infNFSe></NFSe>`;
const KEY = '4216404215644178000142000000000005626123453655456';

describe('Sinal pela sincronização ADN', () => {
  it('nota de produção no leiaute antigo (como a nº 56 do Emissor Nacional) não gera sinal', () => {
    expect(dpsLayoutInNfse(nfse(OLD))).toBe('nt004');
    expect(adnLayoutSignals('production', [{ nfse: { access_key: KEY, xml: nfse(OLD) } }])).toEqual([]);
  });
  it('nota de produção já no release 2 gera sinal com a chave', () => {
    expect(adnLayoutSignals('production', [{ nfse: { access_key: KEY, xml: nfse(R2) } }])).toEqual([{ kind: 'adn_nt009', reference: KEY, layout: 'nt009r2' }]);
  });
  it('homologação nunca gera sinal; XML ilegível não gera sinal', () => {
    expect(adnLayoutSignals('sandbox', [{ nfse: { access_key: KEY, xml: nfse(R2) } }])).toEqual([]);
    expect(adnLayoutSignals('production', [{ nfse: { access_key: KEY, xml: '<NFSe/>' } }, {}])).toEqual([]);
  });
});

describe('Sinal por E1235 em DPS no leiaute antigo', () => {
  it('produção, nt004, E1235: sinal com o id da nota', () => {
    expect(rejectionLayoutSignal('production', 'inv-1', OLD, ['E1235'])).toEqual({ kind: 'nt004_e1235', reference: 'inv-1', layout: 'nt004' });
  });
  it('DPS no release 2, outro código ou homologação: sem sinal', () => {
    expect(rejectionLayoutSignal('production', 'inv-1', R2, ['E1235'])).toBeNull();
    expect(rejectionLayoutSignal('production', 'inv-1', OLD, ['E0640'])).toBeNull();
    expect(rejectionLayoutSignal('sandbox', 'inv-1', OLD, ['E1235'])).toBeNull();
  });
});

describe('Saúde: leiaute do governo em produção', () => {
  const NOW = Date.parse('2026-12-08T12:00:00Z');
  const base: HealthSnapshot = { now: new Date(NOW).toISOString(), heartbeats: {}, last_scheduler_run: null, daily_today: null, queue: {}, api_5xx: {}, stuck_invoices: [], stuck_events: [], certificates: [], government: [] };
  const run = (layout_signals: NonNullable<HealthSnapshot['layout_signals']>) => evaluateHealth({ snapshot: { ...base, layout_signals }, ping: { ok: true, ms: 100, version: '5' }, previous: null, now: NOW });
  const block = (r: ReturnType<typeof run>) => r.blocks.find(b => b.id === 'leiaute_governo')!;
  it('sem sinais: ok e nenhum alerta', () => {
    const r = run({ production_old_layout: true, since: null, signals: {} });
    expect(block(r).state).toBe('ok'); expect(r.problems.filter(p => p.block === 'leiaute_governo')).toEqual([]);
  });
  it('nota ADN no NT 009: problema com e-mail', () => {
    const r = run({ production_old_layout: true, since: null, signals: { adn_nt009: { count: 1, last_at: '2026-12-08T11:00:00Z', last_reference: KEY } } });
    expect(block(r).state).toBe('problema');
    const plan = planAlerts([], r.problems, NOW, true);
    expect(plan.emails.problema?.map(e => e.key)).toContain('leiaute_governo:adn_nt009');
  });
  it('E1235 em DPS antiga: problema', () => {
    const r = run({ production_old_layout: true, since: null, signals: { nt004_e1235: { count: 2, last_at: '2026-12-08T11:00:00Z', last_reference: 'inv-1' } } });
    expect(r.problems.map(p => p.key)).toContain('leiaute_governo:nt004_e1235');
  });
  it('produção já no NT 009: sinais não alertam', () => {
    const r = run({ production_old_layout: false, since: null, signals: { adn_nt009: { count: 5, last_at: '2026-12-08T11:00:00Z', last_reference: KEY } } });
    expect(block(r).state).toBe('ok');
  });
});
