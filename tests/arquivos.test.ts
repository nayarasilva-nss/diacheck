import assert from "node:assert/strict";
import test from "node:test";
import { areaDoCaminho, arquivoDaEmpresa, caminhoDoArquivo, empresaDoCaminho, enderecoDoArquivo, podeAbrirArquivo, tipoDoArquivo } from "../lib/arquivos";

const priv = "https://abc123xyz.private.blob.vercel-storage.com/org-1/evidencias/5-9-1700-foto%20a.jpg";
const pub = "https://abc123xyz.public.blob.vercel-storage.com/org-1/documentos/x.pdf";

test("reconhece o tipo do endereço e recusa o que não é do armazenamento", () => {
  assert.equal(tipoDoArquivo(priv), "privado");
  assert.equal(tipoDoArquivo(pub), "publico");
  for (const u of ["http://abc.private.blob.vercel-storage.com/x", "https://evil.com/x", "https://private.blob.vercel-storage.com.evil.com/x", "https://x.private.blob.vercel-storage.com.evil.com/x", "nada", ""]) {
    assert.equal(tipoDoArquivo(u), "outro", u);
  }
});

test("caminho, empresa e área", () => {
  assert.equal(caminhoDoArquivo(priv), "org-1/evidencias/5-9-1700-foto a.jpg");
  assert.equal(empresaDoCaminho("org-12/suporte/x.png"), 12);
  assert.equal(empresaDoCaminho("org-0/x"), null);
  assert.equal(empresaDoCaminho("org-1x/x"), null);
  assert.equal(empresaDoCaminho("outra/org-1/x"), null);
  assert.equal(areaDoCaminho("org-1/auditorias/x"), "auditorias");
  assert.equal(areaDoCaminho("org-1/coisa/x"), "outra");
});

test("telas usam o DiaCheck para arquivo privado e o endereço direto para o antigo", () => {
  assert.equal(enderecoDoArquivo(priv), `/api/arquivo?u=${encodeURIComponent(priv)}`);
  assert.equal(enderecoDoArquivo(pub), pub);
  assert.equal(enderecoDoArquivo("/kenkyo-logo.png"), "/kenkyo-logo.png");
});

test("só grava arquivo da pasta da própria empresa", () => {
  assert.equal(arquivoDaEmpresa(priv, 1), true);
  assert.equal(arquivoDaEmpresa(priv, 2), false);
  assert.equal(arquivoDaEmpresa("https://evil.com/org-1/x.jpg", 1), false);
});

test("quem pode abrir o quê", () => {
  const lider = { id: 5, organizationId: 1, profile: "lider" };
  const gestor = { id: 6, organizationId: 1, profile: "gestor" };
  const master = { id: 7, organizationId: 1, profile: "master" };
  const outraEmpresa = { id: 8, organizationId: 2, profile: "gestor" };
  assert.equal(podeAbrirArquivo(lider, "org-1/evidencias/a.jpg"), true);
  assert.equal(podeAbrirArquivo(lider, "org-1/documentos/a.pdf"), true);
  assert.equal(podeAbrirArquivo(outraEmpresa, "org-1/evidencias/a.jpg"), false);
  assert.equal(podeAbrirArquivo(outraEmpresa, "org-1/documentos/a.pdf"), false);
  assert.equal(podeAbrirArquivo(lider, "org-1/auditorias/a.jpg"), false);
  assert.equal(podeAbrirArquivo(gestor, "org-1/auditorias/a.jpg"), true);
  assert.equal(podeAbrirArquivo(lider, "org-1/suporte/a.jpg"), false);
  assert.equal(podeAbrirArquivo(lider, "org-1/suporte/a.jpg", { donoDoChamado: true }), true);
  assert.equal(podeAbrirArquivo(gestor, "org-1/suporte/a.jpg"), false);
  assert.equal(podeAbrirArquivo(master, "org-2/suporte/a.jpg"), true);
  assert.equal(podeAbrirArquivo(master, "org-2/evidencias/a.jpg"), false);
  assert.equal(podeAbrirArquivo(lider, "org-1/qualquer/a.jpg"), false);
  assert.equal(podeAbrirArquivo({ id: 1, organizationId: null, profile: "lider" }, "org-1/evidencias/a.jpg"), false);
});
