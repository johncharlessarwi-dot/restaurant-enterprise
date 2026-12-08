import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { hasPermission, type Role } from "@/lib/access-control";
import InventoryConsole from "./inventory-console";

export const dynamic = "force-dynamic";
export default async function InventoryPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!hasPermission(session.role as Role, "inventory:manage")) redirect("/");
  return <div className="main"><header className="topbar"><div><div className="eyebrow">Restaurant operations</div><h1>Inventory management</h1><p className="subtle">{session.name} · {session.role} · Active branch stock</p></div><Link className="logout-button" href="/">Dashboard</Link></header><InventoryConsole/></div>;
}
