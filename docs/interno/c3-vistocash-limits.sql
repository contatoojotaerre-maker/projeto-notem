-- C3: staged only; apply together with the owner's publication approval.
-- Data-only change: does not alter grants, RLS, counters, slots or defaults.
DO $limits$
DECLARE
 target uuid := '24d11bd3-9f9c-451c-8fb4-4e9a67aa9c05';
 before_values jsonb; after_values jsonb;
BEGIN
 PERFORM 1 FROM public.organizations WHERE id=target AND slug='vistocash-tczydv' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'VISTOCASH_ORGANIZATION_NOT_CONFIRMED'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('bucket',bucket,'max_hits',max_hits,'window_seconds',window_seconds) ORDER BY bucket),'[]'::jsonb)
 INTO before_values FROM public.api_rate_limit_overrides WHERE organization_id=target AND bucket IN ('pdf','geral','geral_organizacao','geral_rajada');
 INSERT INTO public.api_rate_limit_overrides AS existing (organization_id,bucket,max_hits,window_seconds)
 VALUES
  (target,'pdf',60,60),
  (target,'geral',600,60),
  (target,'geral_organizacao',600,60),
  (target,'geral_rajada',100,10)
 ON CONFLICT (organization_id,bucket) DO UPDATE SET max_hits=excluded.max_hits,window_seconds=excluded.window_seconds
 WHERE existing.max_hits IS DISTINCT FROM excluded.max_hits OR existing.window_seconds IS DISTINCT FROM excluded.window_seconds;
 SELECT jsonb_agg(jsonb_build_object('bucket',bucket,'max_hits',max_hits,'window_seconds',window_seconds) ORDER BY bucket)
 INTO after_values FROM public.api_rate_limit_overrides WHERE organization_id=target AND bucket IN ('pdf','geral','geral_organizacao','geral_rajada');
 IF before_values IS DISTINCT FROM after_values THEN
 INSERT INTO public.admin_audit_events(action,organization_id,target_type,target_id,details)
 VALUES('api.limites_alterados',target,'api_rate_limit_overrides',target,
 jsonb_build_object('before',before_values,'after',after_values,'source','c3_approved_activation','environments',jsonb_build_array('sandbox','production'),'pdf_concurrency',2));
 END IF;
END $limits$;
