import assert from "node:assert/strict";
import test from "node:test";
import { entraNaConta, unidadeDoChecklist } from "../lib/indicadores";

const base = { date: "2026-12-10", pessoaDesde: "2026-07-01", modeloDesde: "2026-07-01", modeloAtivo: true, respondeuAlgo: false, tudoNaoSeAplica: false };

test("checklist normal sem resposta é esperado", () => {
  assert.equal(entraNaConta(base), true);
});

test("modelo criado depois do dia não era esperado", () => {
  assert.equal(entraNaConta({ ...base, modeloDesde: "2026-12-14" }), false);
  assert.equal(entraNaConta({ ...base, date: "2026-12-14", modeloDesde: "2026-12-14" }), true);
});

test("pessoa que entrou depois do dia não faltou", () => {
  assert.equal(entraNaConta({ ...base, pessoaDesde: "2026-12-14" }), false);
});

test("modelo arquivado: sem resposta não é esperado, com resposta o histórico fica", () => {
  assert.equal(entraNaConta({ ...base, modeloAtivo: false }), false);
  assert.equal(entraNaConta({ ...base, modeloAtivo: false, respondeuAlgo: true }), true);
});

test("resposta de modelo novo antes da data de criação ainda conta", () => {
  assert.equal(entraNaConta({ ...base, modeloDesde: "2026-12-14", respondeuAlgo: true }), true);
});

test("resposta de antes do cadastro da pessoa continua contando", () => {
  assert.equal(entraNaConta({ ...base, pessoaDesde: "2026-12-14", respondeuAlgo: true }), true);
});

test("tudo não se aplica sai da conta", () => {
  assert.equal(entraNaConta({ ...base, respondeuAlgo: true, tudoNaoSeAplica: true }), false);
});

test("unidade do checklist vem das respostas, não do cadastro de hoje", () => {
  const d = (h: number) => new Date(Date.UTC(2026, 11, 10, h));
  assert.equal(unidadeDoChecklist([{ unitId: 2, completedAt: d(10) }], 7), 2);
  assert.equal(unidadeDoChecklist([{ unitId: 2, completedAt: d(10) }, { unitId: 3, completedAt: d(15) }], 7), 3);
  assert.equal(unidadeDoChecklist([{ unitId: null, completedAt: d(10) }], 7), 7);
  assert.equal(unidadeDoChecklist([], 7), 7);
});
