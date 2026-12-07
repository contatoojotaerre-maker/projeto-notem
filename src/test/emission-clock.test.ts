import { describe, expect, it } from 'vitest';
import { emissionClock } from '@/lib/emission-clock';
import { rejectionProcessedAt } from '@/lib/rejection-record';
import { buildDps } from '@/lib/dps';
import { fixture } from './dps-fixtures';
const brt = (t: string) => Date.parse(`2026-12-07T${t}-03:00`);
describe('horário de emissão com margem de 3 minutos', () => {
  it('horário normal', () => expect(emissionClock(brt('15:10:55.700'))).toEqual({ emittedAt: '2026-12-07T15:07:55-03:00', competence: '2026-12-07' }));
  it('00:00:30 → 00:00:00', () => expect(emissionClock(brt('00:00:30'))).toEqual({ emittedAt: '2026-12-07T00:00:00-03:00', competence: '2026-12-07' }));
  it('00:02:59 → 00:00:00', () => expect(emissionClock(brt('00:02:59'))).toEqual({ emittedAt: '2026-12-07T00:00:00-03:00', competence: '2026-12-07' }));
  it('00:03:01 → 00:00:01', () => expect(emissionClock(brt('00:03:01'))).toEqual({ emittedAt: '2026-12-07T00:00:01-03:00', competence: '2026-12-07' }));
  it('23:59:59 → 23:56:59 mesmo dia', () => expect(emissionClock(brt('23:59:59'))).toEqual({ emittedAt: '2026-12-07T23:56:59-03:00', competence: '2026-12-07' }));
  it('relógio UTC já no dia seguinte usa data e fuso de Brasília', () => expect(emissionClock(Date.parse('2026-12-08T02:59:30Z'))).toEqual({ emittedAt: '2026-12-07T23:56:30-03:00', competence: '2026-12-07' }));
  it('formato −03:00 sem milissegundos', () => expect(emissionClock(brt('10:00:00.999')).emittedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/));
  for (const layout of ['nt004', 'nt009r2'] as const) it(`DPS ${layout} leva o horário ajustado`, () => {
    const c = emissionClock(brt('00:01:00')); const v = { ...fixture(), emittedAt: c.emittedAt, competence: c.competence };
    const xml = (buildDps as unknown as (i: unknown, l: string) => { xml: string })(v, layout).xml;
    expect(xml).toContain('<dhEmi>2026-12-07T00:00:00-03:00</dhEmi>'); expect(xml).toContain('<dCompet>2026-12-07</dCompet>');
  });
});
describe('registro da recusa', () => {
  it('lê dhProc', () => expect(rejectionProcessedAt({ dataHoraProcessamento: '2026-12-07T15:10:52-03:00' })).toBe('2026-12-07T18:10:52.000Z'));
  it('sem dhProc fica vazio', () => expect(rejectionProcessedAt({ erros: [] })).toBeNull());
});
