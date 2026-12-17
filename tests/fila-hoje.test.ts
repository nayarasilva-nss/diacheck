import assert from "node:assert/strict";
import test from "node:test";
import { ordenarFila, urgenciaDoChecklist, urgenciaDaPendencia, type ItemDaFila } from "../lib/fila-hoje";

const it = (chave: string, nivel: 0 | 1 | 2, ordem = 0): ItemDaFila => ({ chave, titulo: chave, meta: "", href: "/", acao: "Abrir", nivel, ordem });

test("fila: atrasados primeiro, depois por prazo, depois sem prazo; empate mantém a ordem recebida", () => {
  const r = ordenarFila([it("sem1", 2), it("prazo-tarde", 1, 900), it("atrasado", 0, 600), it("prazo-cedo", 1, 700), it("sem2", 2)]);
  assert.deepEqual(r.map((x) => x.chave), ["atrasado", "prazo-cedo", "prazo-tarde", "sem1", "sem2"]);
});

test("urgência do checklist pelo horário-limite", () => {
  assert.deepEqual(urgenciaDoChecklist(null, 600, null), { nivel: 2, ordem: 0, meta: "" });
  assert.equal(urgenciaDoChecklist(540, 600, "09:00").nivel, 0);
  assert.equal(urgenciaDoChecklist(540, 600, "09:00").meta, "venceu às 09:00");
  assert.equal(urgenciaDoChecklist(720, 600, "12:00").nivel, 1);
  assert.equal(urgenciaDoChecklist(600, 600, "10:00").nivel, 1); // no minuto exato ainda não venceu
});

test("urgência da pendência do diário", () => {
  assert.equal(urgenciaDaPendencia(null, "2026-12-18").nivel, 2);
  assert.equal(urgenciaDaPendencia("2026-12-17", "2026-12-18").meta, "prazo vencido");
  assert.equal(urgenciaDaPendencia("2026-12-18", "2026-12-18").meta, "prazo hoje");
  assert.deepEqual(urgenciaDaPendencia("2026-12-20", "2026-12-18"), { nivel: 1, ordem: 2000, meta: "prazo 20/12" });
});
