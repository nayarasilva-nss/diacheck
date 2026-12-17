import assert from "node:assert/strict";
import test from "node:test";
import { validarSenha } from "../lib/auth/senha";

test("recusa senha curta, comum, repetida ou igual ao login", () => {
  assert.match(validarSenha("abc123")!, /pelo menos 8/);
  assert.match(validarSenha("12345678")!, /comum/);
  assert.match(validarSenha("Senha123")!, /comum/);
  assert.match(validarSenha("aaaaaaaa")!, /repetido/);
  assert.match(validarSenha("fernanda.silva", "Fernanda.Silva")!, /igual ao login/);
  assert.match(validarSenha("12121212")!, /simples/);
});

test("aceita senhas razoáveis, com acento e espaço", () => {
  assert.equal(validarSenha("cozinha-0725"), null);
  assert.equal(validarSenha("Maçã Verde 9"), null);
  assert.equal(validarSenha("tresPalavrasJuntas"), null);
});
