import { createServerFn } from '@tanstack/react-start';
import { z } from './validation';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getLayoutStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { readLayoutStatus } = await import('./platform-settings-admin.server');
  return readLayoutStatus(context.supabase);
});
export const updateNt009Start = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ value: z.string().min(16).max(40) }).parse(d))
  .handler(async ({ context, data }) => {
    const { changeNt009Start } = await import('./platform-settings-admin.server');
    return changeNt009Start(context.supabase, context.userId, data.value);
  });
export const updateFiscalPlatformSetting = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ setting: z.enum(['ibscbs_required_sandbox_from', 'ibscbs_required_production_from', 'nt009r2_sandbox_starts_at', 'nt009r2_production_starts_at', 'v102_sandbox_starts_at', 'v102_production_starts_at', 'adn_v102_production_from']), value: z.string().max(40) }).parse(d))
  .handler(async ({ context, data }) => {
    const { changeFiscalSetting } = await import('./platform-settings-admin.server');
    return changeFiscalSetting(context.supabase, context.userId, data.setting, data.value);
  });
export const WHATSAPP_PATTERN = /^55\d{10,11}$/;
export const getSupportSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { readSupportSettings } = await import('./platform-settings-admin.server');
  return readSupportSettings(context.supabase);
});
export const updateSupportSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ email: z.union([z.literal(''), z.string().trim().max(254).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'E-mail inválido.')]), whatsapp: z.union([z.literal(''), z.string().trim().regex(WHATSAPP_PATTERN, 'WhatsApp inválido. Use só números, com 55 e o DDD (ex.: 5548999990000).')]) }).parse(d))
  .handler(async ({ context, data }) => {
    const { changeSupportSettings } = await import('./platform-settings-admin.server');
    return changeSupportSettings(context.supabase, context.userId, data.email, data.whatsapp);
  });
