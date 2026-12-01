// @vitest-environment node
// Runtime XSD check (src/lib/dps-xsd.server.ts): same verdicts as the official-schema script used by the other tests.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { buildDps } from "../lib/dps";
import {
  DPS_XSD_INVALID_PREFLIGHT_MESSAGE,
  forceDpsXsdUnavailableForTests,
  validateDpsXsd,
  xsdPreflightRefusal,
} from "../lib/dps-xsd.server";
import { examples, fixture } from "./dps-fixtures";

const zipFile = (zip: string, name: string) => execFileSync("unzip", ["-p", zip, name]);
describe("Validação XSD no servidor", () => {
  it("cópias de execução são idênticas aos pacotes oficiais", () => {
    for (const f of [
      "DPS_v1.01.xsd",
      "tiposComplexos_v1.01.xsd",
      "tiposSimples_v1.01.xsd",
      "xmldsig-core-schema.xsd",
    ]) {
      expect(readFileSync(`src/lib/xsd/schemas/nt004/${f}`)).toEqual(
        zipFile(
          "docs/referencias/esquemas/nfse-esquemas_xsd-v1-01-20260209.zip",
          `Schemas/1.01/${f}`,
        ),
      );
      expect(readFileSync(`src/lib/xsd/schemas/nt009r2/${f}`)).toEqual(
        zipFile("docs/referencias/rtc-release2/esquemas-xsd-producao-restrita-20261124.zip", f),
      );
    }
  });
  it("exemplos válidos em cada leiaute de envio (nt004 e release 2)", async () => {
    for (const layout of ["nt004", "nt009r2"] as const)
      for (const v of [...Object.values(examples()), { ...fixture(), series: 900 }])
        expect(await validateDpsXsd(buildDps(v, layout).xml, layout)).toEqual({ status: "valid" });
  });
  it("DPS do release 1 (E1235 de 30/11) é inválida no release 2 e aponta indDest", async () => {
    const r = await validateDpsXsd(buildDps(fixture(), "nt009r1").xml, "nt009r2");
    expect(r.status).toBe("invalid");
    expect(r.status === "invalid" && r.detail).toMatch(/Element 'serv'.*indDest/);
  });
  it("DPS de um leiaute é inválida no outro", async () => {
    expect((await validateDpsXsd(buildDps(fixture(), "nt009r2").xml, "nt004")).status).toBe(
      "invalid",
    );
    expect((await validateDpsXsd(buildDps(fixture(), "nt004").xml, "nt009r2")).status).toBe(
      "invalid",
    );
  });
  it("XML malformado ou com DTD/entidade não é aceito", async () => {
    expect((await validateDpsXsd("<DPS", "nt009r2")).status).toBe("invalid");
    const evil =
      '<?xml version="1.0"?><!DOCTYPE d [<!ENTITY x SYSTEM "file:///etc/passwd">]>' +
      buildDps(fixture(), "nt009r2")
        .xml.replace(/^<\?xml[^>]*>/, "")
        .replace("<verAplic>notem-1.0", "<verAplic>&x;");
    expect((await validateDpsXsd(evil, "nt009r2")).status).toBe("invalid");
  });
  it('leiaute sem esquema oficial (release 4) é "indisponível", nunca "válido"', async () => {
    expect(await validateDpsXsd("<x/>", "nt009r4")).toEqual({
      status: "unavailable",
      reason: "SEM_ESQUEMA_nt009r4",
    });
  });
});

describe("Antes da numeração", () => {
  it("validador funcionando e DPS inválida: recusa com mensagem sem nome da plataforma", async () => {
    const msg = await xsdPreflightRefusal(buildDps(fixture(), "nt009r1").xml, "nt009r2");
    expect(msg).toBe(DPS_XSD_INVALID_PREFLIGHT_MESSAGE);
    expect(msg).toContain("nenhum número foi usado");
    expect(msg).not.toMatch(/notem/i);
  });
  it("DPS válida: segue", async () => {
    expect(await xsdPreflightRefusal(buildDps(fixture(), "nt009r2").xml, "nt009r2")).toBeNull();
  });
  it("validador indisponível: não bloqueia (o envio confere de novo e registra)", async () => {
    forceDpsXsdUnavailableForTests("LIBXML2_WASM_AUSENTE");
    try {
      expect(await xsdPreflightRefusal("<DPS", "nt009r2")).toBeNull();
    } finally {
      forceDpsXsdUnavailableForTests(null);
    }
  });
});
