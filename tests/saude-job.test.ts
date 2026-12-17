import assert from "node:assert/strict";
import test from "node:test";
import { saudeDoJob, tempoPorExtenso } from "../lib/saude-job";

const agora = new Date("2026-12-18T12:00:00Z");
const antes = (min: number) => new Date(agora.getTime() - min * 60000);

test("estado do job conforme o tempo desde a última rodada", () => {
  assert.equal(saudeDoJob(antes(3), agora).estado, "ok");
  assert.equal(saudeDoJob(antes(25), agora).estado, "ok");
  assert.equal(saudeDoJob(antes(26), agora).estado, "atencao");
  assert.equal(saudeDoJob(antes(60), agora).estado, "atencao");
  assert.equal(saudeDoJob(antes(61), agora).estado, "parado");
  assert.deepEqual(saudeDoJob(null, agora), { estado: "sem-registro", minutos: null });
});

test("tempo por extenso", () => {
  assert.equal(tempoPorExtenso(7), "7 min");
  assert.equal(tempoPorExtenso(135), "2 h 15 min");
  assert.equal(tempoPorExtenso(3000), "2 dia(s)");
});
