/** Apenas empresas ativas podem acessar dados ou executar ações protegidas. */
export function organizationHasAccess(status: string | null | undefined): boolean {
  return status === "active";
}
