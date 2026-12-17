import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/dal";
import { organizationHasAccess } from "@/lib/auth/organization-access";
import { logout } from "@/lib/auth/actions";

export default async function ContaStatusPage() {
  const user = await getSessionUser();
  if (organizationHasAccess(user.organizationStatus)) redirect("/hoje");
  const isPending = user.organizationStatus === "pending";

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>{isPending ? "Conta em análise" : "Conta desativada"}</h1>
        <p>
          {isPending
            ? "Recebemos o cadastro da sua empresa e ele está sendo revisado pela nossa equipe. Assim que for aprovado, você já poderá usar o sistema normalmente com este mesmo login."
            : "O acesso da sua empresa está indisponível. Se você acha que isso é um engano, entre em contato com quem administra sua conta no DiaCheck."}
        </p>
        <form action={logout}>
          <button className="btn-login" type="submit">Sair</button>
        </form>
      </div>
    </div>
  );
}
