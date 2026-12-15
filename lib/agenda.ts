// Regras da agenda, sem banco: repetição e quem pode o quê.
import { isGestorProfile } from "@/lib/auth/profile";

export type Alcance = "eu" | "pessoas" | "unidade" | "todos";
export type Repete = "nao" | "semanal" | "mensal";

export const REPETE_LABEL: Record<Repete, string> = { nao: "Não repete", semanal: "Toda semana", mensal: "Todo mês" };

const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export function somarDias(iso: string, n: number) {
  return new Date(utc(iso) + n * 86_400_000).toISOString().slice(0, 10);
}

/** O compromisso acontece neste dia? Mensal no dia 31 pula os meses sem dia 31. */
export function aconteceEm(e: { date: string; repete: string }, dia: string) {
  if (dia < e.date) return false;
  if (dia === e.date) return true;
  if (e.repete === "semanal") return (utc(dia) - utc(e.date)) % (7 * 86_400_000) === 0;
  if (e.repete === "mensal") return dia.slice(8) === e.date.slice(8);
  return false;
}

/** Para quem cada perfil pode marcar. */
export function alcancesPermitidos(profile: string): Alcance[] {
  if (isGestorProfile(profile)) return ["pessoas", "unidade", "todos", "eu"];
  if (profile === "gerente") return ["pessoas", "unidade", "eu"];
  return ["eu"];
}

type Evento = { alcance: string; unitId: number | null; createdById: number; pessoas: number[] };
type Pessoa = { id: number; profile: string; unitId: number | null };

export function podeVer(e: Evento, u: Pessoa) {
  if (e.createdById === u.id) return true;
  if (e.alcance === "eu") return false;
  if (isGestorProfile(u.profile) || e.alcance === "todos") return true;
  if (e.alcance === "unidade") return e.unitId !== null && e.unitId === u.unitId;
  return e.pessoas.includes(u.id);
}

export function podeMexer(e: Evento, u: Pessoa) {
  return e.createdById === u.id || (e.alcance !== "eu" && isGestorProfile(u.profile));
}
