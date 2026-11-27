import { getCurrentUser } from "@/lib/auth/dal";
import { listarTickets, pessoasParaChamado } from "@/lib/data/suporte";
import { isMaster } from "@/lib/suporte";
import { SuporteBoard } from "./SuporteBoard";

export default async function SuportePage() {
  const user = await getCurrentUser();
  const master = isMaster(user);
  const [tickets, pessoas] = await Promise.all([listarTickets(user), master ? pessoasParaChamado() : Promise.resolve(undefined)]);

  return (
    <>
      <div className="page-topbar">
        <h2 style={{ marginBottom: 0 }}>Suporte</h2>
      </div>
      <p className="items-count" style={{ margin: "4px 0 14px" }}>
        {master
          ? "Chamados de todas as empresas. Você recebe um aviso no celular a cada chamado novo ou resposta."
          : "Algo não funciona ou ficou com dúvida? Abra um chamado e acompanhe a resposta por aqui. Você recebe um aviso no celular quando responderem."}
      </p>
      <SuporteBoard
        tickets={tickets.map((t) => ({
          id: t.id,
          assunto: t.assunto,
          categoria: t.categoria,
          status: t.status,
          updatedAt: t.updatedAt.toISOString(),
          userId: t.userId,
          userName: t.userName,
          organizationName: t.organizationName,
          openedById: t.openedById,
          openedByName: t.openedByName,
        }))}
        master={master}
        organizationId={user.organizationId ?? 0}
        pessoas={pessoas}
      />
    </>
  );
}
