// Official-schema check of every DPS before it reaches the government (approved 01/12/2026):
// - validator working and DPS invalid → refused ("not sent"), before numbering whenever possible;
// - validator unavailable (did not load / technical error) → the DPS is sent and the bypass is counted in Saúde.
import type { DpsLayout } from "./dps-layout";
import nt004Dps from "./xsd/schemas/nt004/DPS_v1.01.xsd?raw";
import nt004Complex from "./xsd/schemas/nt004/tiposComplexos_v1.01.xsd?raw";
import nt004Simple from "./xsd/schemas/nt004/tiposSimples_v1.01.xsd?raw";
import nt004Dsig from "./xsd/schemas/nt004/xmldsig-core-schema.xsd?raw";
import r2Dps from "./xsd/schemas/nt009r2/DPS_v1.01.xsd?raw";
import r2Complex from "./xsd/schemas/nt009r2/tiposComplexos_v1.01.xsd?raw";
import r2Simple from "./xsd/schemas/nt009r2/tiposSimples_v1.01.xsd?raw";
import r2Dsig from "./xsd/schemas/nt009r2/xmldsig-core-schema.xsd?raw";
import v102Dps from "./xsd/schemas/nt009v102/DPS_v1.02.xsd?raw";
import v102Complex from "./xsd/schemas/nt009v102/tiposComplexos_v1.02.xsd?raw";
import v102Simple from "./xsd/schemas/nt009v102/tiposSimples_v1.02.xsd?raw";
import v102Dsig from "./xsd/schemas/nt009v102/xmldsig-core-schema.xsd?raw";
import v102PedReg from "./xsd/schemas/nt009v102/pedRegEvento_v1.02.xsd?raw";
import v102Events from "./xsd/schemas/nt009v102/tiposEventos_v1.02.xsd?raw";

export type XsdResult =
  | { status: "valid" }
  | { status: "invalid"; detail: string }
  | { status: "unavailable"; reason: string };
export const DPS_XSD_INVALID_MESSAGE =
  "A DPS não atende ao esquema oficial da NFS-e em vigor neste ambiente. Nada foi enviado ao governo.";
export const DPS_XSD_INVALID_PREFLIGHT_MESSAGE =
  "A DPS não atende ao esquema oficial da NFS-e em vigor neste ambiente. Nada foi enviado ao governo e nenhum número foi usado.";

// Official defect of the 09/02/2026 package: ^/$ are literals in XSD patterns; corrected only in memory (approved).
const SERIES_OFFICIAL = 'value="^0{0,4}\\d{1,5}$"',
  SERIES_FIXED = 'value="0{0,4}\\d{1,5}"';
type SchemaKey = DpsLayout | "pedRegEvento_v1.02";
const V102_BASE = {
  "tiposComplexos_v1.02.xsd": v102Complex,
  "tiposSimples_v1.02.xsd": v102Simple,
  "xmldsig-core-schema.xsd": v102Dsig,
};
/** Root file of each schema set (the first key of sources()). */
function sources(layout: SchemaKey): Record<string, string> | null {
  if (layout === "nt009v102") return { "DPS_v1.02.xsd": v102Dps, ...V102_BASE };
  if (layout === "pedRegEvento_v1.02")
    return { "pedRegEvento_v1.02.xsd": v102PedReg, "tiposEventos_v1.02.xsd": v102Events, ...V102_BASE };
  if (layout === "nt004") {
    if (nt004Simple.split(SERIES_OFFICIAL).length !== 2) throw new Error("XSD_SERIE_PADRAO_MUDOU");
    return {
      "DPS_v1.01.xsd": nt004Dps,
      "tiposComplexos_v1.01.xsd": nt004Complex,
      "tiposSimples_v1.01.xsd": nt004Simple.replace(SERIES_OFFICIAL, SERIES_FIXED),
      "xmldsig-core-schema.xsd": nt004Dsig,
    };
  }
  if (layout === "nt009r2")
    return {
      "DPS_v1.01.xsd": r2Dps,
      "tiposComplexos_v1.01.xsd": r2Complex,
      "tiposSimples_v1.01.xsd": r2Simple,
      "xmldsig-core-schema.xsd": r2Dsig,
    };
  return null; // nt009r1 is never sent; nt009r4 has no official XSD yet.
}

type Lib = typeof import("./xsd/vendor/index.mjs");
type Validator = { validate(doc: unknown): void };
let libPromise: Promise<Lib> | null = null;
const validators = new Map<SchemaKey, Validator>();
let active: Record<string, Uint8Array> = {};
const open = new Map<number, { b: Uint8Array; o: number }>();
let nextFd = 1;

async function lib(): Promise<Lib> {
  libPromise ??= (async () => {
    // The vendored shims are side-effect-only imports, dropped by the build (package.json sideEffects: false).
    const S = Symbol as unknown as { metadata?: symbol; dispose?: symbol };
    S.metadata ??= Symbol.for("Symbol.metadata");
    S.dispose ??= Symbol.for("Symbol.dispose");
    const mods = (await import("./xsd/wasm")).default;
    (globalThis as { __notemLibxml2?: unknown }).__notemLibxml2 = mods;
    const l: Lib = await import("./xsd/vendor/index.mjs");
    // Schemas are read only from memory: no network, no file system, no other name.
    l.xmlRegisterInputProvider({
      match: (u: string) => Object.hasOwn(active, u.split("/").pop() ?? ""),
      open: (u: string) => {
        const b = active[u.split("/").pop() ?? ""];
        if (!b) return undefined;
        const fd = nextFd++;
        open.set(fd, { b, o: 0 });
        return fd;
      },
      read: (fd: number, buf: Uint8Array) => {
        const s = open.get(fd);
        if (!s) return -1;
        const n = Math.min(buf.length, s.b.length - s.o);
        buf.set(s.b.subarray(s.o, s.o + n));
        s.o += n;
        return n;
      },
      close: (fd: number) => open.delete(fd),
    });
    return l;
  })();
  try {
    return await libPromise;
  } catch (e) {
    libPromise = null;
    throw e;
  }
}
async function validatorFor(layout: SchemaKey): Promise<Validator | null> {
  const cached = validators.get(layout);
  if (cached) return cached;
  const src = sources(layout);
  if (!src) return null;
  const l = await lib();
  const enc = new TextEncoder();
  active = Object.fromEntries(Object.entries(src).map(([k, v]) => [k, enc.encode(v)]));
  const root = Object.keys(src)[0]!;
  const schemaDoc = l.XmlDocument.fromString(src[root]!, { url: `mem:///${root}` });
  const v = l.XsdValidator.fromDoc(schemaDoc) as unknown as Validator;
  validators.set(layout, v);
  return v;
}

let forcedUnavailable: string | null = null;
/** For tests: simulate a validator that did not load (null restores the real one). */
export function forceDpsXsdUnavailableForTests(reason: string | null) {
  forcedUnavailable = reason;
}

/** Validates an unsigned or signed DPS against the official XSD of its layout. Never throws. */
export async function validateDpsXsd(xml: string, layout: DpsLayout): Promise<XsdResult> {
  return validateXsd(xml, layout);
}
/** Event request (pedRegEvento) of the 1.02 package; the 1.01 events keep their current checks. Never throws. */
export async function validateEventXsdV102(xml: string): Promise<XsdResult> {
  return validateXsd(xml, "pedRegEvento_v1.02");
}
async function validateXsd(xml: string, layout: SchemaKey): Promise<XsdResult> {
  let v: Validator | null;
  let l: Lib;
  if (forcedUnavailable) return { status: "unavailable", reason: forcedUnavailable };
  try {
    v = await validatorFor(layout);
    if (!v) return { status: "unavailable", reason: `SEM_ESQUEMA_${layout}` };
    l = await lib();
  } catch (e) {
    return { status: "unavailable", reason: e instanceof Error ? e.message.slice(0, 120) : "ERRO" };
  }
  // The DPS never carries a DTD: any DOCTYPE/ENTITY is refused before parsing (same rule as every fiscal XML reader).
  if (/<!(DOCTYPE|ENTITY)/i.test(xml))
    return { status: "invalid", detail: "DTD/entidades não são aceitos na DPS." };
  let doc: { dispose(): void } | null = null;
  try {
    // XML is parsed without DTD/entities (libxml2 defaults: no network, no entity substitution).
    try {
      doc = l.XmlDocument.fromString(xml) as unknown as { dispose(): void };
    } catch (e) {
      return { status: "invalid", detail: detailOf(e) };
    }
    try {
      v.validate(doc);
      return { status: "valid" };
    } catch (e) {
      if (e instanceof l.XmlValidateError) return { status: "invalid", detail: detailOf(e) };
      return {
        status: "unavailable",
        reason: e instanceof Error ? e.message.slice(0, 120) : "ERRO",
      };
    }
  } finally {
    try {
      doc?.dispose();
    } catch {
      /* ignore */
    }
  }
}
/** First schema message without namespaces, e.g. "Element 'serv': This element is not expected. Expected is ( indDest )." */
function detailOf(e: unknown): string {
  const d =
    (e as { details?: { message?: string }[] }).details?.[0]?.message ??
    (e instanceof Error ? e.message : "");
  return d
    .replace(/\{http:\/\/www\.sped\.fazenda\.gov\.br\/nfse\}/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

/** Before numbering: message of refusal when the validator works and the DPS is invalid; null otherwise (an unavailable
 * validator never blocks here — the send step checks again and counts the bypass). */
export async function xsdPreflightRefusal(xml: string, layout: DpsLayout): Promise<string | null> {
  const x = await validateDpsXsd(xml, layout);
  if (x.status !== "invalid") return null;
  console.error("DPS_XSD_INVALIDA_ANTES_NUMERACAO", layout, x.detail);
  return DPS_XSD_INVALID_PREFLIGHT_MESSAGE;
}
type BypassDb = {
  from(table: "dps_xsd_bypasses"): {
    insert(row: {
      environment: "sandbox" | "production";
      invoice_id: string | null;
      stage: "envio";
      layout: string;
      reason: string;
    }): PromiseLike<{ error: unknown }>;
  };
};
/** Counts a DPS sent without validation (validator unavailable). Never throws: monitoring never blocks issuance. */
export async function recordXsdBypass(
  db: unknown,
  environment: "sandbox" | "production",
  invoiceId: string,
  layout: DpsLayout,
  reason: string,
) {
  console.error("DPS_XSD_INDISPONIVEL", invoiceId, layout, reason);
  try {
    const r = await (db as BypassDb).from("dps_xsd_bypasses").insert({
      environment,
      invoice_id: invoiceId,
      stage: "envio",
      layout,
      reason: reason.slice(0, 120),
    });
    if (r.error) console.error("DPS_XSD_BYPASS_NAO_REGISTRADO", invoiceId);
  } catch {
    console.error("DPS_XSD_BYPASS_NAO_REGISTRADO", invoiceId);
  }
}
