-- Pre-activation rollback-only test; requires no permanent VistoCash overrides.
DO $dry$
DECLARE target uuid:='24d11bd3-9f9c-451c-8fb4-4e9a67aa9c05'; prior_count integer; n integer;
 activation text:=$activation$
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
$activation$;
BEGIN
 IF EXISTS(SELECT FROM public.api_rate_limit_overrides WHERE organization_id=target) THEN RAISE EXCEPTION 'C3_TEST_REQUIRES_UNACTIVATED_TARGET'; END IF;
 SELECT count(*) INTO prior_count FROM public.admin_audit_events WHERE organization_id=target AND action='api.limites_alterados';
 BEGIN
  EXECUTE activation;
  EXECUTE activation;
  SELECT count(*) INTO n FROM public.admin_audit_events WHERE organization_id=target AND action='api.limites_alterados';
  IF n<>prior_count+1 THEN RAISE EXCEPTION 'C3_AUDIT_NOT_IDEMPOTENT'; END IF;
  IF (SELECT count(*) FROM public.api_rate_limit_overrides WHERE organization_id=target AND ((bucket='pdf' AND max_hits=60 AND window_seconds=60) OR (bucket IN ('geral','geral_organizacao') AND max_hits=600 AND window_seconds=60) OR (bucket='geral_rajada' AND max_hits=100 AND window_seconds=10)))<>4 THEN RAISE EXCEPTION 'C3_ACTIVATION_VALUES_FAILED'; END IF;
  IF NOT EXISTS(SELECT FROM public.admin_audit_events WHERE organization_id=target AND action='api.limites_alterados' AND details->'before'='[]'::jsonb AND jsonb_array_length(details->'after')=4 AND details->>'source'='c3_approved_activation') THEN RAISE EXCEPTION 'C3_AUDIT_DETAILS_FAILED'; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX004',MESSAGE='C3_ACTIVATION_ROLLBACK';
 EXCEPTION WHEN SQLSTATE 'ZX004' THEN RAISE NOTICE 'C3_ACTIVATION_DATABASE_OK: four exact overrides, one before/after audit, repeated activation idempotent; all rolled back.';
 END;
 IF EXISTS(SELECT FROM public.api_rate_limit_overrides WHERE organization_id=target) THEN RAISE EXCEPTION 'C3_ACTIVATION_ROLLBACK_FAILED'; END IF;
 IF (SELECT count(*) FROM public.admin_audit_events WHERE organization_id=target AND action='api.limites_alterados')<>prior_count THEN RAISE EXCEPTION 'C3_AUDIT_ROLLBACK_FAILED'; END IF;
END $dry$;
