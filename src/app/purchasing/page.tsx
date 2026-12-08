import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { hasPermission, type Role } from "@/lib/access-control";
import PurchasingConsole from "./purchasing-console";

export const dynamic = "force-dynamic";

export default async function PurchasingPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!hasPermission(session.role as Role, "inventory:manage")) redirect("/");
  return <main className="main purchasing-shell">
    <header className="topbar">
      <div><div className="eyebrow">SUPPLY CHAIN / {session.role}</div><h1>Suppliers & purchasing</h1><p className="subtle">Manage branch suppliers, purchase orders and goods received.</p></div>
      <Link className="nav-link" href="/">Back to overview</Link>
    </header>
    <PurchasingConsole />
    <footer className="subtle" style={{padding:"24px 2px",fontSize:11}}>Purchase receipts update on-hand stock and the stock movement ledger atomically.</footer>
  </main>;
}
