import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { hasPermission, type Role } from "@/lib/access-control";
import KitchenBoard from "./kitchen-board";

export const dynamic = "force-dynamic";

export default async function KitchenPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!hasPermission(session.role as Role, "orders:view")) redirect("/");
  return (
    <div className="main">
      <header className="topbar">
        <div><div className="eyebrow">Restaurant operations</div><h1>Kitchen display</h1><p className="subtle">{session.name} · {session.role} · Active branch queue</p></div>
        <Link className="logout-button" href="/">Dashboard</Link>
      </header>
      <KitchenBoard role={session.role} />
    </div>
  );
}
