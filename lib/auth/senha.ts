// Regra de senha (sem rede nem banco, para poder testar). Vale para senhas novas;
// quem já tem senha antiga continua entrando normalmente.

export const SENHA_MIN = 8;

const COMUNS = new Set([
  "12345678", "123456789", "1234567890", "11111111", "00000000", "87654321", "12341234",
  "senha123", "senha1234", "mudar123", "mudar@123", "abc12345", "abcd1234", "qwerty123",
  "password", "password1", "passw0rd", "brasil123", "brasil2026", "kenkyo123", "kenkyo2026",
  "diacheck", "diacheck1", "diacheck123", "trocar123", "teste123", "admin123", "admin1234",
]);

function semAcento(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Devolve a mensagem de erro, ou null se a senha é aceitável. */
export function validarSenha(senha: string, login = ""): string | null {
  if (senha.length < SENHA_MIN) return `A senha precisa ter pelo menos ${SENHA_MIN} caracteres`;
  const s = semAcento(senha);
  if (COMUNS.has(s)) return "Essa senha é muito comum. Escolha outra.";
  if (/^(.)\1+$/.test(s)) return "A senha não pode ser um caractere repetido.";
  if (login && s === semAcento(login)) return "A senha não pode ser igual ao login.";
  if (/^\d+$/.test(s) && new Set(s).size <= 3) return "Essa senha é muito simples. Misture letras e números.";
  return null;
}
