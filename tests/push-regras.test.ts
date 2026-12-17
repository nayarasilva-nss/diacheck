import assert from "node:assert/strict";
import test from "node:test";
import { classificarFalha, deveApagarAparelho, devolverAviso, MAX_RECUSAS } from "../lib/push-regras";

test("classifica as falhas do serviço de push", () => {
  assert.equal(classificarFalha(404), "morta");
  assert.equal(classificarFalha(410), "morta");
  for (const s of [undefined, 408, 429, 500, 502, 503]) assert.equal(classificarFalha(s), "temporaria", String(s));
  for (const s of [400, 401, 403, 413]) assert.equal(classificarFalha(s), "recusada", String(s));
});

test("só apaga aparelho morto, ou recusado várias vezes seguidas", () => {
  assert.equal(deveApagarAparelho("morta", 0), true);
  assert.equal(deveApagarAparelho("temporaria", 99), false);
  assert.equal(deveApagarAparelho("recusada", 0), false);
  assert.equal(deveApagarAparelho("recusada", MAX_RECUSAS - 2), false);
  assert.equal(deveApagarAparelho("recusada", MAX_RECUSAS - 1), true);
});

test("aviso volta para a fila só se ninguém recebeu e houve erro passageiro", () => {
  assert.equal(devolverAviso({ enviados: 0, temporarias: 1 }), true);
  assert.equal(devolverAviso({ enviados: 1, temporarias: 1 }), false);
  assert.equal(devolverAviso({ enviados: 0, temporarias: 0 }), false);
});
