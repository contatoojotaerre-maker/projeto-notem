ALTER TABLE public.invoice_dps_attempts DROP CONSTRAINT invoice_dps_attempts_disposition_check;
ALTER TABLE public.invoice_dps_attempts ADD CONSTRAINT invoice_dps_attempts_disposition_check CHECK (disposition IN ('used_externally','rejected'));
ALTER TABLE public.invoice_dps_attempts ADD COLUMN IF NOT EXISTS government_processed_at timestamptz;