// NT 009 release 3 (07/12/2026): the code before the DV becomes DPS series + 4 alphanumeric characters.
import { describe, it, expect } from "vitest";
import { isAccessKey, NFSE_ID_PATTERN } from "../lib/fiscal-ids";
import { accessKeyIssuer } from "../lib/fiscal-events";

const today = "42138072215644178000304000000000000326118271465240"; // nota 3 da JR (produção, leiaute atual)
const r3 = today.slice(0, 40) + "00900" + "A7Z9" + "0";
describe("Chave da NFS-e no release 3", () => {
  it("chaves atuais continuam aceitas", () => {
    expect(isAccessKey(today)).toBe(true);
    expect(NFSE_ID_PATTERN.test(`NFS${today}`)).toBe(true);
  });
  it("série + 4 alfanuméricos antes do DV são aceitos", () => {
    expect(r3).toHaveLength(50);
    expect(isAccessKey(r3)).toBe(true);
    expect(NFSE_ID_PATTERN.test(`NFS${r3}`)).toBe(true);
  });
  it("emitente (município, tipo, CNPJ) é lido igual", () => {
    expect(accessKeyIssuer(r3)).toEqual(accessKeyIssuer(today));
  });
  it("letras fora das posições previstas e minúsculas continuam recusadas", () => {
    expect(isAccessKey(today.slice(0, 30) + "A" + today.slice(31))).toBe(false);
    expect(isAccessKey(today.slice(0, 45) + "a7z9" + "0")).toBe(false);
    expect(isAccessKey(today.slice(0, 49) + "A")).toBe(false);
  });
});
