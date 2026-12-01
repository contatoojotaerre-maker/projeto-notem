-- DPS sent without the official-schema check because the validator was unavailable (approved 01/12/2026):
-- counted for System health and its e-mail alerts. Private: service role only.
CREATE TABLE public.dps_xsd_bypasses (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  environment public.environment NOT NULL,
  invoice_id uuid,
  stage text NOT NULL CHECK (stage IN ('antes_numeracao', 'envio')),
  layout text NOT NULL CHECK (layout ~ '^nt[0-9a-z]{3,8}$'),
  reason text NOT NULL CHECK (length(reason) <= 120)
);
CREATE INDEX dps_xsd_bypasses_recent ON public.dps_xsd_bypasses (created_at);
ALTER TABLE public.dps_xsd_bypasses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dps_xsd_bypasses FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.dps_xsd_bypasses TO service_role;

-- Snapshot gains the per-environment count of the last 24 h (only the definition text is extended).
DO $$
DECLARE def text; marker text := '''government'', coalesce(';
BEGIN
  SELECT pg_get_functiondef('public.health_snapshot'::regproc) INTO def;
  IF (length(def) - length(replace(def, marker, ''))) / length(marker) <> 1 THEN RAISE EXCEPTION 'health_snapshot: marcador inesperado'; END IF;
  EXECUTE replace(def, marker, $x$'xsd_bypass', (SELECT coalesce(jsonb_object_agg(env, q), '{}'::jsonb) FROM (
      SELECT e::text AS env, jsonb_build_object(
        'day', (SELECT count(*) FROM public.dps_xsd_bypasses b WHERE b.environment = e AND b.created_at > now() - interval '24 hours'),
        'last_at', (SELECT max(b.created_at) FROM public.dps_xsd_bypasses b WHERE b.environment = e),
        'last_reason', (SELECT b.reason FROM public.dps_xsd_bypasses b WHERE b.environment = e ORDER BY b.created_at DESC LIMIT 1)) AS q
      FROM unnest(enum_range(NULL::public.environment)) e) s),
  $x$ || marker);
END $$;

CREATE OR REPLACE FUNCTION public.cleanup_health_data()
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  DELETE FROM public.government_calls WHERE created_at < now() - interval '30 days';
  DELETE FROM public.health_checks WHERE created_at < now() - interval '30 days';
  DELETE FROM public.health_alerts WHERE state = 'ok' AND resolved_at < now() - interval '30 days';
  DELETE FROM public.dps_xsd_bypasses WHERE created_at < now() - interval '90 days';
$function$;
REVOKE ALL ON FUNCTION public.cleanup_health_data() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_health_data() TO service_role;
REVOKE ALL ON FUNCTION public.health_snapshot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.health_snapshot() TO service_role;