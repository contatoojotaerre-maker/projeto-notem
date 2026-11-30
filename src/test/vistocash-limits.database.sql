-- Rollback-only: all temporary overrides, counters and slots are rolled back.
DO $test$
DECLARE
 target uuid := '24d11bd3-9f9c-451c-8fb4-4e9a67aa9c05';
 baseline jsonb; unrelated jsonb; rule record; response jsonb; n integer; total integer:=0;
 scope text; env text; s1 uuid; s2 uuid; s3 uuid;
BEGIN
 IF NOT EXISTS(SELECT FROM public.organizations WHERE id=target AND slug='vistocash-tczydv') THEN RAISE EXCEPTION 'VISTOCASH_NOT_CONFIRMED'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY organization_id,bucket),'[]'::jsonb) INTO baseline FROM public.api_rate_limit_overrides o;
 BEGIN
  INSERT INTO public.api_rate_limit_overrides AS existing (organization_id,bucket,max_hits,window_seconds)
  VALUES(target,'pdf',60,60),(target,'geral',600,60),(target,'geral_organizacao',600,60),(target,'geral_rajada',100,10)
  ON CONFLICT(organization_id,bucket) DO UPDATE SET max_hits=excluded.max_hits,window_seconds=excluded.window_seconds;
  SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY organization_id,bucket),'[]'::jsonb) INTO unrelated
   FROM public.api_rate_limit_overrides o WHERE organization_id<>target OR bucket NOT IN ('pdf','geral','geral_organizacao','geral_rajada');
  IF unrelated IS DISTINCT FROM (SELECT coalesce(jsonb_agg(x ORDER BY x->>'organization_id',x->>'bucket'),'[]'::jsonb) FROM jsonb_array_elements(baseline) x WHERE x->>'organization_id'<>target::text OR x->>'bucket' NOT IN ('pdf','geral','geral_organizacao','geral_rajada')) THEN RAISE EXCEPTION 'UNRELATED_OVERRIDES_CHANGED'; END IF;
  FOREACH env IN ARRAY ARRAY['sandbox','production'] LOOP
   FOR rule IN SELECT * FROM (VALUES('pdf',60,60),('geral',600,60),('geral_organizacao',600,60),('geral_rajada',100,10)) v(bucket,mx,win) LOOP
    scope:='teste-c3:'||gen_random_uuid()||':'||env;
    FOR n IN 1..rule.mx+1 LOOP
     response:=public.api_rate_check(target,jsonb_build_array(jsonb_build_object('scope',scope,'bucket',rule.bucket,'max',1,'window',rule.win)));
     IF (response->>'allowed')::boolean IS DISTINCT FROM (n<=rule.mx) THEN RAISE EXCEPTION 'BOUNDARY_FAILED % % % %',env,rule.bucket,n,response; END IF;
     total:=total+1;
    END LOOP;
    IF response->>'bucket'<>rule.bucket OR (response->>'retry_after')::integer NOT BETWEEN 1 AND rule.win THEN RAISE EXCEPTION 'RETRY_AFTER_FAILED %',response; END IF;
   END LOOP;
  END LOOP;
  scope:='teste-c3:'||gen_random_uuid();
  FOR n IN 1..21 LOOP
   response:=public.api_rate_check(NULL,jsonb_build_array(jsonb_build_object('scope',scope,'bucket','pdf','max',20,'window',60)));
   IF (response->>'allowed')::boolean IS DISTINCT FROM (n<=20) THEN RAISE EXCEPTION 'PDF_DEFAULT_CHANGED'; END IF;
   total:=total+1;
  END LOOP;
  scope:='teste-c3-slot:'||gen_random_uuid();
  s1:=public.api_slot_acquire(scope,2,60);s2:=public.api_slot_acquire(scope,2,60);s3:=public.api_slot_acquire(scope,2,60);
  IF s1 IS NULL OR s2 IS NULL OR s3 IS NOT NULL THEN RAISE EXCEPTION 'PDF_CONCURRENCY_CHANGED'; END IF;
  PERFORM public.api_slot_release(s1);
  IF public.api_slot_acquire(scope,2,60) IS NULL THEN RAISE EXCEPTION 'PDF_SLOT_RELEASE_FAILED'; END IF;
  IF total<>2749 THEN RAISE EXCEPTION 'MISSING_ASSERTIONS %',total; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX003',MESSAGE='ROLLBACK_C3_SUCCESS';
 EXCEPTION WHEN SQLSTATE 'ZX003' THEN
  RAISE NOTICE 'VISTOCASH_LIMITS_DATABASE_OK: 2749 rate boundary assertions, 2 environments, defaults, unrelated overrides, concurrency 2; all rolled back.';
 END;
 SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY organization_id,bucket),'[]'::jsonb) INTO unrelated FROM public.api_rate_limit_overrides o;
 IF baseline IS DISTINCT FROM unrelated THEN RAISE EXCEPTION 'C3_ROLLBACK_FAILED'; END IF;
END $test$;
