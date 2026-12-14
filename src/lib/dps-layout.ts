// DPS layout profiles. One builder (dps.ts) emits every profile; the differences live only here.
// Profiles follow the official NT 009 releases (gov.br cronograma): nt004 = XSD of 09/02/2026 (production until the
// configured start); nt009r1 = release 1 (kept only to read/convert stored bases); nt009r2 = release 2 (restricted
// production since 24/11/2026, production with releases 1-3 on 07/12/2026: indDest mandatory at the root of infDPS);
// nt009r4 = release 4 (Simples Nacional: regApIBSCBSSN, cAtvSN; Anexo VI v1.04.01), off until an admin sets its start
// per environment; it has no official XSD yet, so it is tested by the Anexo VI structure.
export type DpsLayout = "nt004" | "nt009r1" | "nt009r2" | "nt009v102" | "nt009r4";
/** Value of the versao attribute of the DPS root and of pedRegEvento: 1.01 endpoint (old) or 1.02 endpoint (NT 009, 08/12/2026). */
export type LayoutVersion = "1.01" | "1.02";
export type LayoutProfile = {
  label: string;
  finNFSe: boolean;
  alphanumericCnpj: boolean;
  ibsCbs: boolean;
  destAtRoot: boolean;
  simplesIbsCbs: boolean;
  cServOrder: readonly string[];
  xmlVersion: LayoutVersion;
};
const R1_CSERV = ["cTribNac", "cTribMun", "cNBS", "cIntContrib", "xDescServ"] as const;
export const DPS_LAYOUTS: Record<DpsLayout, LayoutProfile> = {
  nt004: {
    label: "Leiaute atual (XSD de 09/02/2026)",
    finNFSe: false,
    alphanumericCnpj: false,
    ibsCbs: false,
    destAtRoot: false,
    simplesIbsCbs: false,
    cServOrder: ["cTribNac", "cTribMun", "xDescServ", "cNBS", "cIntContrib"],
    xmlVersion: "1.01",
  },
  nt009r1: {
    label: "NT 009 (release 1)",
    finNFSe: true,
    alphanumericCnpj: true,
    ibsCbs: true,
    destAtRoot: false,
    simplesIbsCbs: false,
    cServOrder: R1_CSERV,
    xmlVersion: "1.01",
  },
  nt009r2: {
    label: "NT 009 (release 2)",
    finNFSe: true,
    alphanumericCnpj: true,
    ibsCbs: true,
    destAtRoot: true,
    simplesIbsCbs: false,
    cServOrder: R1_CSERV,
    xmlVersion: "1.01",
  },
  // Official 1.02 package of 08/12/2026: same DPS structure notem builds as release 2 (emitRepres, gDesconto order and
  // the 10 real-estate adjustments are groups notem never sends); only versao="1.02" and the 1.02 endpoint differ.
  nt009v102: {
    label: "NT 009 — versão 1.02 (XSD de 08/12/2026)",
    finNFSe: true,
    alphanumericCnpj: true,
    ibsCbs: true,
    destAtRoot: true,
    simplesIbsCbs: false,
    cServOrder: R1_CSERV,
    xmlVersion: "1.02",
  },
  nt009r4: {
    label: "NT 009 (release 4 — Simples Nacional, Anexo VI v1.04.01)",
    finNFSe: true,
    alphanumericCnpj: true,
    ibsCbs: true,
    destAtRoot: true,
    simplesIbsCbs: true,
    cServOrder: ["cTribNac", "cTribMun", "cNBS", "cAtvSN", "cIntContrib", "xDescServ"],
    xmlVersion: "1.01",
  },
};
export const LAYOUT_NOT_CONVERTIBLE = "DPS_LEIAUTE_NAO_CONVERSIVEL";
export const IBSCBS_OLD_LAYOUT_ERROR = "DPS_IBSCBS_LEIAUTE_ANTERIOR";
/** Default production start of NT 009 (releases 1-3 together): 07/12/2026 00:00 in Brasília (UTC-3), official schedule of 27/11/2026. */
export const DEFAULT_NT009R1_PRODUCTION_START = "2026-12-07T03:00:00.000Z";
/** The previous XSD only accepts numeric CNPJ, key and Ids: the API appends the configured start date to this message. */
export const ALPHANUMERIC_CNPJ_LAYOUT_MESSAGE =
  "CNPJ alfanumérico só pode ser usado em produção a partir da vigência da NT 009";
export const ALPHANUMERIC_CNPJ_CONVERSION_ERROR = "DPS_CNPJ_ALFANUMERICO_LEIAUTE_ANTERIOR";
/** True when the DPS carries letters in its Id or in any CNPJ / replaced key (only the NT 009 layout accepts them). */
export function dpsHasAlphanumericCnpj(xml: string) {
  return /Id="DPS[^"]*[A-Z][^"]*"/.test(xml) || /<(CNPJ|chSubstda)>[^<]*[A-Z][^<]*<\//.test(xml);
}
/** finNFSe sent by notem: 0 = regular NFS-e (credit/debit notes are not issued). */
export const REGULAR_FIN_NFSE = "0";

/**
 * Layout in force at a given moment. Sandbox (restricted production) always uses the newest official release (2);
 * production switches from nt004 to release 2 at the configured start (an unreadable value falls back to the default).
 * Release 4 only after its configured start per environment.
 */
export function chooseDpsLayout(
  environment: "sandbox" | "production",
  now: Date | number,
  productionStart?: string | null,
  r4Start?: string | null,
  v102Start?: string | null,
): DpsLayout {
  const at = typeof now === "number" ? now : now.getTime();
  const r4 = Date.parse(r4Start ?? "");
  if (Number.isFinite(r4) && at >= r4) return "nt009r4";
  // Version 1.02 per environment from its configured start (empty = off). Moving the date back returns to 1.01.
  const v102 = Date.parse(v102Start ?? "");
  if (Number.isFinite(v102) && at >= v102) return "nt009v102";
  if (environment === "sandbox") return "nt009r2";
  const parsed = Date.parse(productionStart ?? "");
  const start = Number.isFinite(parsed) ? parsed : Date.parse(DEFAULT_NT009R1_PRODUCTION_START);
  return at >= start ? "nt009r2" : "nt004";
}

const header = (xml: string) => {
  const a = xml.indexOf("<tpEmit>"),
    b = xml.indexOf("<cLocEmi>");
  if (a < 0 || b < a) throw new Error("DPS_BASE_INVALIDA");
  return [a, b] as const;
};
/** Layout of a DPS built by notem: finNFSe inside the infDPS header (between tpEmit and cLocEmi) only exists in NT 009. */
export function detectDpsLayout(xml: string): DpsLayout {
  const structure = detectStructure(xml);
  return structure === "nt009r2" && dpsXmlVersion(xml) === "1.02" ? "nt009v102" : structure;
}
/** versao attribute of the DPS root ("1.01" when absent or unreadable). */
export function dpsXmlVersion(xml: string): LayoutVersion {
  const m = /<DPS\b[^>]*\bversao="([^"]+)"/.exec(xml);
  return m?.[1] === "1.02" ? "1.02" : "1.01";
}
function withDpsVersion(xml: string, v: LayoutVersion) {
  const out = xml.replace(/(<DPS\b[^>]*\bversao=")[^"]+(")/, `$1${v}$2`);
  if (dpsXmlVersion(out) !== v) throw new Error("DPS_BASE_INVALIDA");
  return out;
}
const structural = (l: DpsLayout): DpsLayout => (l === "nt009v102" ? "nt009r2" : l);
function detectStructure(xml: string): DpsLayout {
  const [a, b] = header(xml);
  if (!xml.slice(a, b).includes("<finNFSe>")) return "nt004";
  // Releases 2 and 4 always carry indDest at the root of infDPS (before serv); release 1 only inside IBSCBS.
  const dest = xml.indexOf("<indDest>"),
    serv = xml.indexOf("<serv>");
  if (!(dest >= 0 && serv >= 0 && dest < serv)) return "nt009r1";
  return /<(regApIBSCBSSN|cAtvSN)>/.test(xml) ? "nt009r4" : "nt009r2";
}

/** Children of cServ in the order required by the layout (every child is a text element; values are already escaped). */
export function orderCServ(children: Record<string, string>, layout: DpsLayout) {
  return DPS_LAYOUTS[layout].cServOrder.map((n) => children[n] ?? "").join("");
}

/**
 * Same DPS (same number, values and texts) in another layout. Used only when a DPS built before the switch is
 * sent after it, on paths that already allow sending. Tests prove it equals buildDps(input, target).
 */
export function convertDpsLayout(xml: string, target: DpsLayout): string {
  if (detectDpsLayout(xml) === target) return xml;
  // Version (1.01/1.02) is only the root attribute: convert the structure, then set the version of the target.
  const out = convertStructure(withDpsVersion(xml, "1.01"), structural(target));
  return withDpsVersion(out, DPS_LAYOUTS[target].xmlVersion);
}
function convertStructure(xml: string, target: DpsLayout): string {
  const source = detectDpsLayout(xml);
  if (source === target) return xml;
  // nt009r4 needs data absent from earlier bases (regApIBSCBSSN, cAtvSN): never converted; the send is "not sent".
  if (source === "nt009r4" || target === "nt009r4") throw new Error(LAYOUT_NOT_CONVERTIBLE);
  if (!DPS_LAYOUTS[target].ibsCbs && xml.includes("<IBSCBS>"))
    throw new Error(IBSCBS_OLD_LAYOUT_ERROR);
  if (!DPS_LAYOUTS[target].alphanumericCnpj && dpsHasAlphanumericCnpj(xml))
    throw new Error(ALPHANUMERIC_CNPJ_CONVERSION_ERROR);
  let out = moveDest(xml, DPS_LAYOUTS[target].destAtRoot);
  if (detectDpsLayout(out) === target) return out;
  if (DPS_LAYOUTS[target].finNFSe) {
    const [, b] = header(out);
    const rej = out.indexOf("<chNFSeRej>");
    const at = rej >= 0 && rej < b ? rej : b;
    out = out.slice(0, at) + `<finNFSe>${REGULAR_FIN_NFSE}</finNFSe>` + out.slice(at);
  } else {
    const removed = out.replace(`<finNFSe>${REGULAR_FIN_NFSE}</finNFSe>`, "");
    if (removed === out || /<finNFSe>/.test(removed.slice(...header(removed))))
      throw new Error("DPS_FINALIDADE_NAO_CONVERSIVEL");
    out = removed;
  }
  const m = out.match(/<cServ>((?:<(\w+)>[^<]*<\/\2>)+)<\/cServ>/);
  if (!m) throw new Error("DPS_BASE_INVALIDA");
  const children: Record<string, string> = {};
  for (const c of m[1]!.matchAll(/<(\w+)>[^<]*<\/\1>/g)) {
    if (!DPS_LAYOUTS[target].cServOrder.includes(c[1]!) || children[c[1]!])
      throw new Error("DPS_BASE_INVALIDA");
    children[c[1]!] = c[0];
  }
  out = out.replace(m[0], `<cServ>${orderCServ(children, target)}</cServ>`);
  if (detectDpsLayout(out) !== target) throw new Error("DPS_BASE_INVALIDA");
  return out;
}

const ROOT_DEST = `<indDest>0</indDest>`;
/** Release 2 moves indDest (always 0: taker = recipient) from IBSCBS to the root, right before serv. */
function moveDest(xml: string, atRoot: boolean): string {
  const serv = xml.indexOf("<serv>");
  if (serv < 0) throw new Error("DPS_BASE_INVALIDA");
  const rooted = xml.slice(0, serv).endsWith(ROOT_DEST);
  if (atRoot) {
    if (rooted) return xml;
    const inner = xml.replace(
      /(<IBSCBS>(?:<indFinal>[^<]*<\/indFinal>)?(?:<cIndOp>[^<]*<\/cIndOp>)?)<indDest>0<\/indDest>/,
      "$1",
    );
    if (inner.includes("<indDest>")) throw new Error("DPS_BASE_INVALIDA");
    return inner.slice(0, serv) + ROOT_DEST + inner.slice(serv);
  }
  if (!rooted) return xml;
  let out = xml.slice(0, serv - ROOT_DEST.length) + xml.slice(serv);
  if (out.includes("<IBSCBS>"))
    out = out.replace(
      /(<IBSCBS>(?:<indFinal>[^<]*<\/indFinal>)?(?:<cIndOp>[^<]*<\/cIndOp>)?)(<valores>)/,
      `$1${ROOT_DEST}$2`,
    );
  if (out.includes("<indDest>") !== out.includes("<IBSCBS>")) throw new Error("DPS_BASE_INVALIDA");
  return out;
}

/** Layout of the DPS inside an NFS-e (e.g. from the ADN), or null when it cannot be read. Never throws. */
export function dpsLayoutInNfse(xml: string): DpsLayout | null {
  const m = /<DPS[\s>][\s\S]*?<\/DPS>/.exec(xml);
  if (!m) return null;
  try {
    return detectDpsLayout(m[0]);
  } catch {
    return null;
  }
}
