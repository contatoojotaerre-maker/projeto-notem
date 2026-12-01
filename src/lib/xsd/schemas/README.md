Official XSD copies used at runtime by `dps-xsd.server.ts` (the official ZIPs in docs/referencias stay intact):
- `nt004/`: Schemas/1.01 of `nfse-esquemas_xsd-v1-01-20260209.zip` (production until NT 009). TSSerieDPS `^...$`
  is corrected only in memory, exactly as `src/test/validate-dps-xsd.py` does.
- `nt009r2/`: `esquemas-xsd-producao-restrita-20261124.zip` (release 2).
Tests compare every file byte by byte with its ZIP.
