// Signals that the government's production layout changed (owner rule 07/12/2026). Recorded for System health
// only: never throws and never blocks issuance or the ADN sync. Service role only.
import { detectDpsLayout, dpsLayoutInNfse, type DpsLayout } from './dps-layout';

type Env = 'sandbox' | 'production';
type SignalDb = {
  from(table: 'government_layout_signals'): {
    upsert(row: { environment: Env; kind: string; reference: string; layout: string }, o: { onConflict: string; ignoreDuplicates: boolean }): PromiseLike<{ error: unknown }>;
  };
};
export type LayoutSignal = { kind: 'adn_nt009' | 'nt004_e1235'; reference: string; layout: DpsLayout };

/** ADN items of production whose DPS already carries the NT 009 layout (release 1 or later). */
export function adnLayoutSignals(env: Env, items: { nfse?: { access_key: string; xml: string } }[]): LayoutSignal[] {
  if (env !== 'production') return [];
  const out: LayoutSignal[] = [];
  for (const i of items) {
    if (!i.nfse) continue;
    const l = dpsLayoutInNfse(i.nfse.xml);
    if (l && l !== 'nt004') out.push({ kind: 'adn_nt009', reference: i.nfse.access_key, layout: l });
  }
  return out;
}

/** Production DPS in the old layout refused with E1235 (schema failure). */
export function rejectionLayoutSignal(env: Env, invoiceId: string, dps: string | null | undefined, codes: readonly unknown[]): LayoutSignal | null {
  if (env !== 'production' || !dps || !codes.some(c => String(c) === 'E1235')) return null;
  let l: DpsLayout;
  try { l = detectDpsLayout(dps); } catch { return null; }
  return l === 'nt004' ? { kind: 'nt004_e1235', reference: invoiceId, layout: l } : null;
}

export async function recordLayoutSignals(db: unknown, env: Env, signals: LayoutSignal[]) {
  for (const s of signals) {
    try {
      const r = await (db as SignalDb).from('government_layout_signals').upsert({ environment: env, kind: s.kind, reference: s.reference, layout: s.layout }, { onConflict: 'kind,reference', ignoreDuplicates: true });
      if (r.error) console.error('LAYOUT_SIGNAL_NOT_RECORDED', s.kind);
      else console.warn(JSON.stringify({ event: 'government_layout_signal', kind: s.kind, environment: env }));
    } catch { console.error('LAYOUT_SIGNAL_NOT_RECORDED', s.kind); }
  }
}
