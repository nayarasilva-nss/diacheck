import assert from "node:assert/strict";
import test from "node:test";
import { organizationHasAccess } from "../lib/auth/organization-access";
import { empresaPodeUsarErp, selecionarLigacaoErp } from "../lib/erp/connection-policy";

const legado = { organizationId: "7", url: "https://erp.example", token: "test-only" };
const semIntegracao = { url: null, token: null };
const propria = { url: "https://kenkyo.example", token: "test-client" };

test("só empresas ativas acessam os recursos protegidos", () => {
  assert.equal(organizationHasAccess("active"), true);
  for (const status of ["pending", "suspended", "invalid", null, undefined]) {
    assert.equal(organizationHasAccess(status), false);
  }
});

test("somente a empresa autorizada pelo ID pode acessar ERP", () => {
  assert.equal(empresaPodeUsarErp(7, "7"), true);
  assert.equal(empresaPodeUsarErp(8, "7"), false);
  assert.equal(empresaPodeUsarErp(null, "7"), false);
  assert.equal(empresaPodeUsarErp(7, undefined), false);
  assert.equal(empresaPodeUsarErp(7, "07"), false);
});

test("nenhuma outra empresa acessa ERP, mesmo com credenciais próprias", () => {
  assert.equal(selecionarLigacaoErp(8, semIntegracao, legado), null);
  assert.equal(selecionarLigacaoErp(8, propria, legado), null);
  assert.equal(selecionarLigacaoErp(null, semIntegracao, legado), null);
  assert.equal(selecionarLigacaoErp(7, null, legado), null);
  assert.equal(selecionarLigacaoErp(7, propria, { ...legado, organizationId: undefined }), null);
});

test("Kenkyo usa conexão própria ou legada quando estiver configurada", () => {
  assert.deepEqual(selecionarLigacaoErp(7, propria, legado), propria);
  assert.deepEqual(selecionarLigacaoErp(7, semIntegracao, legado), { url: legado.url, token: legado.token });
  assert.equal(selecionarLigacaoErp(7, semIntegracao, { ...legado, token: undefined }), null);
});
