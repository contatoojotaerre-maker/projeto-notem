CREATE TABLE public.government_layout_signals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  environment public.environment NOT NULL,
  kind text NOT NULL CHECK (kind IN ('adn_nt009', 'nt004_e1235')),
  reference text NOT NULL CHECK (length(reference) BETWEEN 1 AND 80),
  layout text NOT NULL CHECK (layout ~ '^nt[0-9a-z]{3,8}$'),
  UNIQUE (kind, reference)
);
CREATE INDEX government_layout_signals_recent ON public.government_layout_signals (created_at);
REVOKE ALL ON public.government_layout_signals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.government_layout_signals TO service_role;
ALTER TABLE public.government_layout_signals ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE def text; marker text := '''government'', coalesce(';
BEGIN
  SELECT pg_get_functiondef('public.health_snapshot'::regproc) INTO def;
  IF (length(def) - length(replace(def, marker, ''))) / length(marker) <> 1 THEN RAISE EXCEPTION 'health_snapshot: marcador inesperado'; END IF;
  EXECUTE replace(def, marker, $x$'layout_signals', (SELECT jsonb_build_object(
      'production_old_layout', coalesce((SELECT now() < p.nt009r1_production_starts_at FROM public.platform_settings p WHERE p.id), false),
      'since', w.since,
      'signals', coalesce((SELECT jsonb_object_agg(k, q) FROM (
         SELECT g.kind AS k, jsonb_build_object('count', count(*), 'last_at', max(g.created_at),
           'last_reference', (array_agg(g.reference ORDER BY g.created_at DESC))[1]) AS q
         FROM public.government_layout_signals g
         WHERE g.environment = 'production' AND g.created_at > w.since GROUP BY g.kind) s), '{}'::jsonb))
    FROM (SELECT coalesce((SELECT max(a.created_at) FROM public.admin_audit_events a WHERE a.action = 'leiaute.vigencia_producao_alterada'), '-infinity'::timestamptz) AS since) w),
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
  DELETE FROM public.government_layout_signals WHERE created_at < now() - interval '90 days';
$function$;
REVOKE ALL ON FUNCTION public.cleanup_health_data() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_health_data() TO service_role;
REVOKE ALL ON FUNCTION public.health_snapshot() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.health_snapshot() TO service_role;