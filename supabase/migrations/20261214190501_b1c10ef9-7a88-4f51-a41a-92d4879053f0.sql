ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS v102_sandbox_starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS v102_production_starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS adn_v102_production_from timestamptz;

ALTER TABLE public.adn_sync_cursors ADD COLUMN IF NOT EXISTS api_version text NOT NULL DEFAULT '1.01';
ALTER TABLE public.adn_sync_cursors ADD CONSTRAINT adn_sync_cursors_api_version_check CHECK (api_version IN ('1.01','1.02'));
ALTER TABLE public.adn_sync_cursors DROP CONSTRAINT adn_sync_cursors_pkey;
ALTER TABLE public.adn_sync_cursors ADD CONSTRAINT adn_sync_cursors_pkey PRIMARY KEY (cnpj, environment, api_version);

ALTER TABLE public.adn_distributions ADD COLUMN IF NOT EXISTS api_version text NOT NULL DEFAULT '1.01';
ALTER TABLE public.adn_distributions ADD CONSTRAINT adn_distributions_api_version_check CHECK (api_version IN ('1.01','1.02'));
ALTER TABLE public.adn_distributions DROP CONSTRAINT adn_distributions_pkey;
ALTER TABLE public.adn_distributions ADD CONSTRAINT adn_distributions_pkey PRIMARY KEY (environment, cnpj, api_version, nsu);

-- The new column is readable/updatable only where the table already is (service role); no client grants added.
REVOKE ALL ON public.adn_distributions FROM anon, authenticated;

DROP FUNCTION public.adn_next_missing_nsu(text, public.environment, bigint);
CREATE FUNCTION public.adn_next_missing_nsu(_cnpj text, _env public.environment, _from bigint, _ver text DEFAULT '1.01')
 RETURNS bigint LANGUAGE sql STABLE SET search_path TO ''
AS $function$
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM public.adn_distributions WHERE cnpj=_cnpj AND environment=_env AND api_version=_ver AND nsu=_from) THEN _from
  ELSE (SELECT min(d.nsu)+1 FROM public.adn_distributions d WHERE d.cnpj=_cnpj AND d.environment=_env AND d.api_version=_ver AND d.nsu>=_from
        AND NOT EXISTS (SELECT 1 FROM public.adn_distributions x WHERE x.cnpj=_cnpj AND x.environment=_env AND x.api_version=_ver AND x.nsu=d.nsu+1)) END $function$;

DROP FUNCTION public.claim_adn_cursors(integer, text, public.environment);
CREATE FUNCTION public.claim_adn_cursors(_limit integer, _cnpj text DEFAULT NULL::text, _env public.environment DEFAULT NULL::public.environment)
 RETURNS TABLE(cnpj text, environment public.environment, api_version text, next_nsu bigint, failures integer, claim_token uuid, company_id uuid, organization_id uuid, actor uuid, request jsonb)
 LANGUAGE plpgsql SET search_path TO ''
AS $function$
#variable_conflict use_column
DECLARE r record; tok uuid; c_id uuid; c_org uuid; c_actor uuid; BEGIN
  FOR r IN SELECT k.cnpj AS kc, k.environment AS ke, k.api_version AS kv FROM public.adn_sync_cursors k
    WHERE k.request IS NOT NULL AND (_cnpj IS NULL OR k.cnpj=_cnpj) AND (_env IS NULL OR k.environment=_env)
      AND k.next_query_at<=now() AND (k.lease_until IS NULL OR k.lease_until<now())
    ORDER BY k.next_query_at LIMIT _limit FOR UPDATE SKIP LOCKED LOOP
    c_id := NULL;
    SELECT c.id, c.organization_id, cc.uploaded_by INTO c_id, c_org, c_actor FROM public.companies c
      JOIN public.company_certificates cc ON cc.company_id=c.id AND cc.organization_id=c.organization_id AND cc.status='active' AND cc.valid_until>now()
      WHERE c.cnpj=r.kc AND c.active AND EXISTS (SELECT 1 FROM public.company_certificate_material m WHERE m.company_id=c.id AND m.organization_id=c.organization_id)
      ORDER BY cc.valid_until DESC, cc.created_at DESC LIMIT 1;
    IF c_id IS NULL THEN
      UPDATE public.adn_sync_cursors k SET status='error', last_error='Nenhuma empresa ativa com certificado válido para este CNPJ.', last_error_code='SEM_CERTIFICADO',
        last_request=k.request||jsonb_build_object('finished_at',now(),'outcome','error','message','Nenhuma empresa ativa com certificado válido para este CNPJ.'), request=NULL, updated_at=now()
        WHERE k.cnpj=r.kc AND k.environment=r.ke AND k.api_version=r.kv;
      CONTINUE;
    END IF;
    tok := gen_random_uuid();
    UPDATE public.adn_sync_cursors k SET claim_token=tok, lease_until=now()+interval '3 minutes', updated_at=now() WHERE k.cnpj=r.kc AND k.environment=r.ke AND k.api_version=r.kv;
    RETURN QUERY SELECT k.cnpj, k.environment, k.api_version, k.next_nsu, k.failures, tok, c_id, c_org, c_actor, k.request FROM public.adn_sync_cursors k WHERE k.cnpj=r.kc AND k.environment=r.ke AND k.api_version=r.kv;
  END LOOP;
END $function$;

DROP FUNCTION public.finish_adn_batch(text, public.environment, uuid, jsonb, jsonb);
CREATE FUNCTION public.finish_adn_batch(_cnpj text, _env public.environment, _token uuid, _items jsonb, _patch jsonb, _ver text DEFAULT '1.01')
 RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $function$
DECLARE k public.adn_sync_cursors; it jsonb; n integer := 0; keep boolean := coalesce((_patch->>'continue')::boolean,false); BEGIN
  SELECT * INTO k FROM public.adn_sync_cursors WHERE cnpj=_cnpj AND environment=_env AND api_version=_ver AND claim_token=_token AND lease_until>now() FOR UPDATE;
  IF k.cnpj IS NULL THEN RAISE EXCEPTION 'ADN_LEASE_LOST'; END IF;
  FOR it IN SELECT x FROM jsonb_array_elements(coalesce(_items,'[]'::jsonb)) x LOOP
    INSERT INTO public.adn_distributions(environment,cnpj,api_version,nsu,document_type,event_type,access_key,generated_at)
      VALUES(_env,_cnpj,_ver,(it->>'nsu')::bigint,it->>'document_type',it->>'event_type',it->>'access_key',(it->>'generated_at')::timestamptz)
      ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN CONTINUE; END IF;
    n := n + 1;
    -- Documents and events stay unique by access key (and key/code/sequence): the same note seen on both endpoints is one row.
    IF it ? 'nfse' THEN PERFORM public.store_nfse_document(_env, it->'nfse', (it->>'nsu')::bigint);
    ELSIF it ? 'event' THEN PERFORM public.store_nfse_event(_env, it->'event', 'adn_dfe'); END IF;
  END LOOP;
  UPDATE public.adn_sync_cursors SET
    next_nsu=greatest(next_nsu, coalesce((_patch->>'next_nsu')::bigint, next_nsu)),
    status=coalesce(_patch->>'status', status), last_query_at=now(),
    next_query_at=coalesce((_patch->>'next_query_at')::timestamptz, now()),
    last_success_at=CASE WHEN _patch->>'status' IS DISTINCT FROM 'error' THEN now() ELSE last_success_at END,
    last_error=CASE WHEN _patch->>'status'='error' THEN _patch->>'last_error' ELSE NULL END,
    last_error_code=CASE WHEN _patch->>'status'='error' THEN _patch->>'last_error_code' ELSE NULL END,
    failures=coalesce((_patch->>'failures')::int, 0), documents_imported=documents_imported+n,
    request=CASE WHEN NOT (_patch ? 'request') THEN request WHEN jsonb_typeof(_patch->'request')='null' THEN NULL ELSE (_patch->'request')||jsonb_build_object('imported',coalesce((_patch->'request'->>'imported')::int,0)+n) END,
    last_request=CASE WHEN _patch ? 'last_request' THEN (_patch->'last_request')||jsonb_build_object('imported',coalesce((_patch->'last_request'->>'imported')::int,0)+n) ELSE last_request END,
    first_completed_at=CASE WHEN coalesce((_patch->>'completed')::boolean,false) THEN coalesce(first_completed_at, now()) ELSE first_completed_at END,
    claim_token=CASE WHEN keep THEN claim_token ELSE NULL END, lease_until=CASE WHEN keep THEN now()+interval '3 minutes' ELSE NULL END, updated_at=now()
  WHERE cnpj=_cnpj AND environment=_env AND api_version=_ver;
  RETURN jsonb_build_object('inserted', n);
END $function$;

-- Builds the request for one cursor row (same rules as before), or NULL when that row cannot start now.
CREATE FUNCTION public.adn_sync_request_for(_cnpj text, _env public.environment, _ver text, _mode text, _months integer, _actor uuid, _org uuid, _strict boolean)
 RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $function$
DECLARE k public.adn_sync_cursors; req jsonb; target timestamptz; lo bigint; hi bigint; m text := _mode; BEGIN
  INSERT INTO public.adn_sync_cursors(cnpj,environment,api_version,status) VALUES(_cnpj,_env,_ver,'pending') ON CONFLICT DO NOTHING;
  SELECT * INTO k FROM public.adn_sync_cursors WHERE cnpj=_cnpj AND environment=_env AND api_version=_ver FOR UPDATE;
  IF k.request IS NOT NULL THEN IF _strict THEN RAISE EXCEPTION 'ADN_EM_ANDAMENTO'; END IF; RETURN NULL; END IF;
  IF k.next_query_at > now() THEN IF _strict THEN RAISE EXCEPTION 'ADN_AGUARDE:%', to_char(k.next_query_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'); END IF; RETURN NULL; END IF;
  IF m='news' AND k.first_completed_at IS NULL THEN
    IF _strict THEN RAISE EXCEPTION 'ADN_NOVIDADES_INDISPONIVEL'; END IF;
    m := 'period'; _months := 1; -- the 1.02 reader starts with one month the first time
  END IF;
  IF m='news' THEN
    req := jsonb_build_object('phase','download','position',k.next_nsu);
  ELSE
    target := now() - make_interval(months => _months);
    SELECT max(nsu)+1 INTO lo FROM public.adn_distributions WHERE cnpj=_cnpj AND environment=_env AND api_version=_ver AND generated_at < target;
    SELECT min(nsu) INTO hi FROM public.adn_distributions WHERE cnpj=_cnpj AND environment=_env AND api_version=_ver AND generated_at >= target;
    lo := coalesce(lo, 0);
    IF hi IS NULL AND k.next_nsu > 0 THEN hi := greatest(k.next_nsu, lo); END IF;
    IF hi IS NOT NULL AND lo >= hi THEN req := jsonb_build_object('phase','download','position',hi,'start_nsu',hi);
    ELSE req := jsonb_build_object('phase','search','lo',lo,'hi',hi,'step',50); END IF;
    req := req || jsonb_build_object('target',target);
  END IF;
  req := req || jsonb_build_object('mode',m,'months',_months,'requested_at',now(),'requested_by',_actor,'organization_id',_org,'imported',0,'steps',0);
  UPDATE public.adn_sync_cursors SET request=req, status='syncing', last_error=NULL, last_error_code=NULL, updated_at=now() WHERE cnpj=_cnpj AND environment=_env AND api_version=_ver;
  RETURN req;
END $function$;
REVOKE ALL ON FUNCTION public.adn_sync_request_for(text, public.environment, text, text, integer, uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.adn_sync_request_for(text, public.environment, text, text, integer, uuid, uuid, boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.request_adn_sync(_cnpj text, _env public.environment, _mode text, _months integer, _actor uuid, _org uuid)
 RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $function$
DECLARE req jsonb; v2 timestamptz; BEGIN
  IF _cnpj !~ '^[0-9A-Z]{12}[0-9]{2}$' OR _mode NOT IN ('news','period') OR (_mode='period' AND (_months IS NULL OR _months NOT IN (1,3,6,12,24))) THEN RAISE EXCEPTION 'ADN_PEDIDO_INVALIDO'; END IF;
  IF NOT public.can_request_adn_sync(_org,_actor) THEN RAISE EXCEPTION 'SEM_PERMISSAO'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE organization_id=_org AND public.normalize_cnpj(cnpj)=_cnpj) THEN RAISE EXCEPTION 'SEM_PERMISSAO'; END IF;
  -- The 1.01 endpoint keeps the current rules and messages; the 1.02 endpoint (production only, once switched on) follows along.
  req := public.adn_sync_request_for(_cnpj,_env,'1.01',_mode,_months,_actor,_org,true);
  IF _env='production' THEN
    SELECT adn_v102_production_from INTO v2 FROM public.platform_settings WHERE id;
    IF v2 IS NOT NULL AND v2 <= now() THEN PERFORM public.adn_sync_request_for(_cnpj,_env,'1.02',_mode,_months,_actor,_org,false); END IF;
  END IF;
  RETURN req;
END $function$;

REVOKE ALL ON FUNCTION public.adn_next_missing_nsu(text, public.environment, bigint, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_adn_cursors(integer, text, public.environment) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_adn_batch(text, public.environment, uuid, jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.adn_next_missing_nsu(text, public.environment, bigint, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_adn_cursors(integer, text, public.environment) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_adn_batch(text, public.environment, uuid, jsonb, jsonb, text) TO service_role;

CREATE OR REPLACE FUNCTION public.set_fiscal_platform_setting(_setting text, _value text, _actor uuid)
 RETURNS public.platform_settings LANGUAGE plpgsql SET search_path TO ''
AS $function$
DECLARE cur public.platform_settings; out public.platform_settings; d date; t timestamptz; before text; BEGIN
  IF _actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = _actor) THEN RAISE EXCEPTION 'SEM_PERMISSAO'; END IF;
  INSERT INTO public.platform_settings(id) VALUES (true) ON CONFLICT DO NOTHING;
  SELECT * INTO cur FROM public.platform_settings WHERE id FOR UPDATE;
  IF _setting IN ('ibscbs_required_sandbox_from', 'ibscbs_required_production_from') THEN
    BEGIN d := _value::date; EXCEPTION WHEN others THEN RAISE EXCEPTION 'DATA_INVALIDA'; END;
    IF d IS NULL OR d < '2026-01-01' OR d > '2035-12-31' THEN RAISE EXCEPTION 'DATA_INVALIDA'; END IF;
    IF _setting = 'ibscbs_required_sandbox_from' THEN before := cur.ibscbs_required_sandbox_from::text;
      UPDATE public.platform_settings SET ibscbs_required_sandbox_from = d, updated_at = now(), updated_by = _actor WHERE id RETURNING * INTO out;
    ELSE before := cur.ibscbs_required_production_from::text;
      UPDATE public.platform_settings SET ibscbs_required_production_from = d, updated_at = now(), updated_by = _actor WHERE id RETURNING * INTO out; END IF;
  ELSIF _setting IN ('nt009r2_sandbox_starts_at', 'nt009r2_production_starts_at', 'v102_sandbox_starts_at', 'v102_production_starts_at', 'adn_v102_production_from') THEN
    IF _value IS NULL OR btrim(_value) = '' THEN t := NULL; ELSE
      BEGIN t := _value::timestamptz; EXCEPTION WHEN others THEN RAISE EXCEPTION 'DATA_INVALIDA'; END;
      IF t < '2026-01-01 00:00:00+00' OR t > '2035-12-31 23:59:59+00' THEN RAISE EXCEPTION 'DATA_INVALIDA'; END IF; END IF;
    CASE _setting
      WHEN 'nt009r2_sandbox_starts_at' THEN before := cur.nt009r2_sandbox_starts_at::text;
        UPDATE public.platform_settings SET nt009r2_sandbox_starts_at = t, updated_at = now(), updated_by = _actor WHERE id RETURNING * INTO out;
      WHEN 'nt009r2_production_starts_at' THEN before := cur.nt009r2_production_starts_at::text;
        UPDATE public.platform_settings SET nt009r2_production_starts_at = t, updated_at = now(), updated_by = _actor WHERE id RETURNING * INTO out;
      WHEN 'v102_sandbox_starts_at' THEN before := cur.v102_sandbox_starts_at::text;
        UPDATE public.platform_settings SET v102_sandbox_starts_at = t, updated_at = now(), updated_by = _actor WHERE id RETURNING * INTO out;
      WHEN 'v102_production_starts_at' THEN before := cur.v102_production_starts_at::text;
        UPDATE public.platform_settings SET v102_production_starts_at = t, updated_at = now(), updated_by = _actor WHERE id RETURNING * INTO out;
      ELSE before := cur.adn_v102_production_from::text;
        UPDATE public.platform_settings SET adn_v102_production_from = t, updated_at = now(), updated_by = _actor WHERE id RETURNING * INTO out;
    END CASE;
  ELSE RAISE EXCEPTION 'CONFIGURACAO_INVALIDA'; END IF;
  INSERT INTO public.admin_audit_events(actor_id, actor_is_platform_admin, action, organization_id, target_type, target_id, details)
  VALUES (_actor, true, 'fiscal.configuracao_plataforma_alterada', NULL, 'platform_settings', NULL, jsonb_build_object('campo', _setting, 'anterior', before, 'novo', nullif(btrim(coalesce(_value, '')), '')));
  RETURN out;
END $function$;