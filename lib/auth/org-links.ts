import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { checklistTypes, jobFunctions, units, users } from "@/lib/db/schema";

type Vinculos = {
  unitId?: number | null;
  jobFunctionId?: number | null;
  userIds?: number[];
  checklistTypeIds?: number[];
};

const unicos = (ids: number[]) => [...new Set(ids)];

async function todosDaEmpresa(
  tabela: typeof units | typeof jobFunctions | typeof users | typeof checklistTypes,
  organizationId: number,
  ids: number[],
) {
  const lista = unicos(ids);
  if (lista.length === 0) return true;
  const achados = await db
    .select({ id: tabela.id })
    .from(tabela)
    .where(and(eq(tabela.organizationId, organizationId), inArray(tabela.id, lista)));
  return achados.length === lista.length;
}

/**
 * Garante que cada unidade, função, pessoa e modelo recebidos pelo formulário
 * pertencem à empresa de quem está salvando. O formulário só oferece opções da
 * própria empresa, mas o servidor não pode confiar nisso: um ID de outra empresa
 * enviado direto criaria um vínculo entre empresas.
 * Devolve a mensagem de erro, ou null se tudo é da empresa.
 */
export async function vinculosForaDaEmpresa(organizationId: number, v: Vinculos): Promise<string | null> {
  if (v.unitId && !(await todosDaEmpresa(units, organizationId, [v.unitId]))) return "Unidade inválida.";
  if (v.jobFunctionId && !(await todosDaEmpresa(jobFunctions, organizationId, [v.jobFunctionId]))) return "Função inválida.";
  if (v.userIds?.length && !(await todosDaEmpresa(users, organizationId, v.userIds))) return "Pessoa inválida.";
  if (v.checklistTypeIds?.length && !(await todosDaEmpresa(checklistTypes, organizationId, v.checklistTypeIds))) return "Modelo de checklist inválido.";
  return null;
}
