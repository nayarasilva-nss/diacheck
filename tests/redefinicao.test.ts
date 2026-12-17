import assert from "node:assert/strict";
import test from "node:test";
import { codigoComFormatoValido, linkAindaVale, novoCodigo, resumoDoCodigo, VALIDADE_LINK_MS } from "../lib/auth/redefinicao";

test("código novo: formato certo, único e o resumo não revela o código", () => {
  const a = novoCodigo(), b = novoCodigo();
  assert.notEqual(a.codigo, b.codigo);
  assert.equal(codigoComFormatoValido(a.codigo), true);
  assert.equal(a.hash, resumoDoCodigo(a.codigo));
  assert.equal(a.hash.length, 64);
  assert.ok(!a.hash.includes(a.codigo));
});

test("recusa códigos com formato errado", () => {
  for (const c of ["", "abc", "x".repeat(42), "x".repeat(44), "../../etc/passwd", "a b".padEnd(43, "c"), "é".repeat(43)]) {
    assert.equal(codigoComFormatoValido(c), false, c);
  }
});

test("link vale uma vez e por 24 horas", () => {
  const agora = new Date("2026-12-18T12:00:00Z");
  const ok = { expiraEm: new Date(agora.getTime() + VALIDADE_LINK_MS), usadoEm: null };
  assert.equal(linkAindaVale(ok, agora), true);
  assert.equal(linkAindaVale({ ...ok, usadoEm: agora }, agora), false);
  assert.equal(linkAindaVale({ ...ok, expiraEm: new Date(agora.getTime() - 1) }, agora), false);
  assert.equal(linkAindaVale(ok, new Date(agora.getTime() + VALIDADE_LINK_MS)), false);
});
