// Layout start administration. Authorization uses the caller's own session (is_platform_admin) before any
// service-role work; the database repeats the check in set_nt009_production_start and writes the audit row.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { chooseDpsLayout, DPS_LAYOUTS, DEFAULT_NT009R1_PRODUCTION_START } from './dps-layout';
import { DEFAULT_IBSCBS_REQUIRED_FROM } from './ibscbs';

type Caller = SupabaseClient<Database>;
export const LAYOUT_DENIED = 'Somente o administrador da plataforma pode alterar o leiaute fiscal.';
export type FiscalDates = { ibsCbsRequiredFrom: { sandbox: string; production: string }; nt009r4Start: { sandbox: string | null; production: string | null }; v102Start: { sandbox: string | null; production: string | null }; adnV102ProductionFrom: string | null };
export type LayoutStatus = { productionStart: string; defaultStart: string; defaultIbsCbsFrom: string; updatedAt: string | null; dates: FiscalDates; current: { sandbox: { layout: string; label: string }; production: { layout: string; label: string } } };
export const FISCAL_SETTINGS = ['ibscbs_required_sandbox_from', 'ibscbs_required_production_from', 'nt009r2_sandbox_starts_at', 'nt009r2_production_starts_at', 'v102_sandbox_starts_at', 'v102_production_starts_at', 'adn_v102_production_from'] as const;
/** Settings that switch the 1.02 endpoint on: they need transmissor v6 (versao_leiaute); switching off is always allowed. */
export const V102_SETTINGS: readonly FiscalSetting[] = ['v102_sandbox_starts_at', 'v102_production_starts_at', 'adn_v102_production_from'];
export const MIN_TRANSMISSOR_V102 = 6;
export const TRANSMISSOR_V102_MESSAGE = 'A versão 1.02 só pode ser ligada quando o transmissor versão 6 ou superior estiver no ar (Saúde do sistema).';
/** Major version reported by the transmissor health route ("6", "6.1", "v6"); null when unknown. */
export function transmissorMajor(v: string | null) { const m = /^v?(\d+)/.exec(v ?? ''); return m ? Number(m[1]) : null; }
export type FiscalSetting = typeof FISCAL_SETTINGS[number];
type Row = { nt009r1_production_starts_at?: string | null; ibscbs_required_sandbox_from?: string | null; ibscbs_required_production_from?: string | null; nt009r2_sandbox_starts_at?: string | null; nt009r2_production_starts_at?: string | null; v102_sandbox_starts_at?: string | null; v102_production_starts_at?: string | null; adn_v102_production_from?: string | null; updated_at?: string | null; updated_by?: string | null } | null;
const SELECT = 'nt009r1_production_starts_at,ibscbs_required_sandbox_from,ibscbs_required_production_from,nt009r2_sandbox_starts_at,nt009r2_production_starts_at,v102_sandbox_starts_at,v102_production_starts_at,adn_v102_production_from,updated_at,updated_by';

export async function isPlatformAdmin(caller: Caller) { const r = await caller.rpc('is_platform_admin'); return r.error ? false : r.data === true; }

function status(row: Row, now: number): LayoutStatus {
  const start = row?.nt009r1_production_starts_at ?? DEFAULT_NT009R1_PRODUCTION_START;
  const dates: FiscalDates = { ibsCbsRequiredFrom: { sandbox: (row?.ibscbs_required_sandbox_from ?? DEFAULT_IBSCBS_REQUIRED_FROM).slice(0, 10), production: (row?.ibscbs_required_production_from ?? DEFAULT_IBSCBS_REQUIRED_FROM).slice(0, 10) }, nt009r4Start: { sandbox: row?.nt009r2_sandbox_starts_at ?? null, production: row?.nt009r2_production_starts_at ?? null }, v102Start: { sandbox: row?.v102_sandbox_starts_at ?? null, production: row?.v102_production_starts_at ?? null }, adnV102ProductionFrom: row?.adn_v102_production_from ?? null };
  const of = (env: 'sandbox' | 'production') => { const l = chooseDpsLayout(env, now, start, dates.nt009r4Start[env], dates.v102Start[env]); return { layout: l, label: DPS_LAYOUTS[l].label }; };
  return { productionStart: start, defaultStart: DEFAULT_NT009R1_PRODUCTION_START, defaultIbsCbsFrom: DEFAULT_IBSCBS_REQUIRED_FROM, updatedAt: row?.updated_by ? row.updated_at ?? null : null, dates, current: { sandbox: of('sandbox'), production: of('production') } };
}

export async function readLayoutStatus(caller: Caller, now = Date.now()): Promise<{ ok: true; status: LayoutStatus } | { ok: false; mensagem: string }> {
  if (!await isPlatformAdmin(caller)) return { ok: false, mensagem: LAYOUT_DENIED };
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const r = await supabaseAdmin.from('platform_settings').select(SELECT).eq('id', true).maybeSingle();
  if (r.error) return { ok: false, mensagem: 'Não foi possível carregar o leiaute fiscal. Tente novamente.' };
  return { ok: true, status: status(r.data, now) };
}

export async function changeNt009Start(caller: Caller, userId: string, value: string, now = Date.now()): Promise<{ ok: true; status: LayoutStatus } | { ok: false; mensagem: string }> {
  if (!await isPlatformAdmin(caller)) return { ok: false, mensagem: LAYOUT_DENIED };
  const parsed = Date.parse(value);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d{3})?(Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(parsed)) return { ok: false, mensagem: 'Informe uma data e hora válidas.' };
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const r = await supabaseAdmin.rpc('set_nt009_production_start', { _value: new Date(parsed).toISOString(), _actor: userId });
  if (r.error) return { ok: false, mensagem: r.error.message.includes('SEM_PERMISSAO') ? LAYOUT_DENIED : r.error.message.includes('DATA_INVALIDA') ? 'A data deve estar entre 2026 e 2035.' : 'Não foi possível salvar. Tente novamente.' };
  return { ok: true, status: status(r.data as Row, now) };
}
/** IBS/CBS obligation dates (YYYY-MM-DD) and release 4 starts (nt009r2_* columns) (ISO with offset, or empty to switch off), audited in the database. */
export async function changeFiscalSetting(caller: Caller, userId: string, setting: FiscalSetting, value: string, now = Date.now()): Promise<{ ok: true; status: LayoutStatus } | { ok: false; mensagem: string }> {
  if (!await isPlatformAdmin(caller)) return { ok: false, mensagem: LAYOUT_DENIED };
  const isDate = setting.startsWith('ibscbs_');
  if (isDate ? !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) : value !== '' && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value)))) return { ok: false, mensagem: isDate ? 'Informe uma data válida.' : 'Informe uma data e hora válidas ou deixe vazio para desligar.' };
  if (V102_SETTINGS.includes(setting) && value !== '') {
    const { pingTransmissor } = await import('./transmissor.server');
    const major = transmissorMajor((await pingTransmissor()).version);
    if (major === null || major < MIN_TRANSMISSOR_V102) return { ok: false, mensagem: TRANSMISSOR_V102_MESSAGE };
  }
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const r = await supabaseAdmin.rpc('set_fiscal_platform_setting', { _setting: setting, _value: isDate || value === '' ? value : new Date(Date.parse(value)).toISOString(), _actor: userId });
  if (r.error) return { ok: false, mensagem: r.error.message.includes('SEM_PERMISSAO') ? LAYOUT_DENIED : r.error.message.includes('DATA_INVALIDA') ? 'A data deve estar entre 2026 e 2035.' : 'Não foi possível salvar. Tente novamente.' };
  return { ok: true, status: status(r.data as Row, now) };
}

// ---------- Support contact (Ajuda) ----------
export const SUPPORT_DENIED = 'Somente o administrador da plataforma pode alterar o contato de suporte.';
export type SupportContact = { email: string | null; whatsapp: string | null };
export async function readSupportSettings(caller: Caller): Promise<{ ok: true; contact: SupportContact } | { ok: false; mensagem: string }> {
  if (!await isPlatformAdmin(caller)) return { ok: false, mensagem: SUPPORT_DENIED };
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const r = await supabaseAdmin.rpc('platform_support_contact'); if (r.error) return { ok: false, mensagem: 'Não foi possível carregar o contato de suporte.' };
  const row = (r.data ?? [])[0]; return { ok: true, contact: { email: row?.support_email ?? null, whatsapp: row?.support_whatsapp ?? null } };
}
/** WhatsApp: digits only with the 55 country code (e.g. 5548999990000); empty fields hide the block in Ajuda. */
export async function changeSupportSettings(caller: Caller, userId: string, email: string, whatsapp: string): Promise<{ ok: true; contact: SupportContact } | { ok: false; mensagem: string }> {
  if (!await isPlatformAdmin(caller)) return { ok: false, mensagem: SUPPORT_DENIED };
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const r = await supabaseAdmin.rpc('set_platform_support', { _email: email, _whatsapp: whatsapp, _actor: userId });
  if (r.error) return { ok: false, mensagem: r.error.message.includes('SEM_PERMISSAO') ? SUPPORT_DENIED : r.error.message.includes('EMAIL_INVALIDO') ? 'E-mail inválido.' : r.error.message.includes('WHATSAPP_INVALIDO') ? 'WhatsApp inválido. Use só números, com 55 e o DDD (ex.: 5548999990000).' : 'Não foi possível salvar. Tente novamente.' };
  const row = (r.data ?? [])[0]; return { ok: true, contact: { email: row?.support_email ?? null, whatsapp: row?.support_whatsapp ?? null } };
}
