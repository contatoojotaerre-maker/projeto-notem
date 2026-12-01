CREATE TABLE public.municipal_iss_rate_learnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  municipality_ibge_code text NOT NULL CHECK (municipality_ibge_code ~ '^[0-9]{7}$'),
  environment public.environment NOT NULL,
  requires_rate boolean NOT NULL,
  government_code text NOT NULL CHECK (government_code IN ('E0640','E0635')),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  cleared_at timestamptz,
  cleared_by text,
  CHECK ((government_code='E0640') = requires_rate),
  CHECK ((cleared_at IS NULL) = (cleared_by IS NULL))
);
CREATE INDEX municipal_iss_rate_learnings_lookup ON public.municipal_iss_rate_learnings (municipality_ibge_code, environment, created_at DESC) WHERE cleared_at IS NULL;
REVOKE ALL ON public.municipal_iss_rate_learnings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.municipal_iss_rate_learnings TO service_role;
ALTER TABLE public.municipal_iss_rate_learnings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.municipal_iss_rate_learnings_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
IF OLD.cleared_at IS NOT NULL OR NEW.id<>OLD.id OR NEW.municipality_ibge_code<>OLD.municipality_ibge_code OR NEW.environment<>OLD.environment OR NEW.requires_rate<>OLD.requires_rate OR NEW.government_code<>OLD.government_code OR NEW.invoice_id<>OLD.invoice_id OR NEW.created_at<>OLD.created_at THEN
RAISE EXCEPTION 'Aprendizado de alíquota é imutável; apenas a limpeza pode ser registrada.'; END IF; RETURN NEW; END $$;
CREATE TRIGGER municipal_iss_rate_learnings_guard BEFORE UPDATE ON public.municipal_iss_rate_learnings FOR EACH ROW EXECUTE FUNCTION public.municipal_iss_rate_learnings_guard();

CREATE OR REPLACE FUNCTION public.validate_guided_fiscal_settings() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $function$ DECLARE rule_error text; BEGIN
rule_error:=public.approximate_tax_rule_error(NEW.simples_nacional_option,NEW.approx_taxes_mode);
IF rule_error IS NOT NULL THEN RAISE EXCEPTION '%',rule_error; END IF;
IF NEW.simples_nacional_option=1 AND (NEW.approx_federal_percent IS NULL OR NEW.approx_state_percent IS NULL OR NEW.approx_municipal_percent IS NULL OR NEW.approx_simples_percent IS NOT NULL) THEN RAISE EXCEPTION 'Para empresas não optantes do Simples, preencha os percentuais federal, estadual e municipal (E0713).'; END IF;
IF NEW.simples_iss_withholding_percent IS NOT NULL THEN
IF NEW.simples_nacional_option<>3 OR NEW.simples_nacional_regime IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'A alíquota do ISS no Simples só pode ser informada para ME/EPP com ISS dentro do Simples (DAS).'; END IF;
IF NEW.simples_iss_withholding_percent NOT BETWEEN 1.8 AND 5 OR NEW.simples_iss_withholding_percent<>round(NEW.simples_iss_withholding_percent,2) THEN RAISE EXCEPTION 'Informe a alíquota do ISS entre 1,80%% e 5,00%%, com até duas casas decimais.'; END IF; END IF; RETURN NEW; END $function$;