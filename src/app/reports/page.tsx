import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { hasPermission, type Role } from "@/lib/access-control";
import LogoutButton from "../logout-button";
import ReportsConsole from "./reports-console";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!hasPermission(session.role as Role, "reports:view")) redirect("/");
  return <div className="shell">
    <aside className="sidebar">
      <Link className="brand" href="/">RESTAURANT <span>ENTERPRISE</span></Link>
      <p className="subtle" style={{ fontSize: 11, marginTop: 8 }}>OPERATIONS PLATFORM</p>
      <nav>
        <div className="nav-label">WORKSPACE</div>
        <Link className="nav-link" href="/">Overview</Link>
        <Link className="nav-link" href="/orders">Orders &amp; POS</Link>
        <Link className="nav-link" href="/reservations">Tables &amp; reservations</Link>
        <Link className="nav-link" href="/kitchen">Kitchen display</Link>
        <Link className="nav-link" href="/inventory">Inventory</Link>
        <Link className="nav-link" href="/purchasing">Suppliers &amp; purchasing</Link>
        <Link className="nav-link" href="/billing">Payments &amp; receipts</Link>
        <Link className="nav-link active" href="/reports">Sales reports</Link>
      </nav>
      <div className="panel" style={{ marginTop: 30, padding: 14 }}>
        <div className="eyebrow">Active branch</div>
        <p style={{ fontSize: 13, fontWeight: 700, margin: "9px 0 4px" }}>{session.name}</p>
        <p className="subtle" style={{ fontSize: 11, margin: 0 }}>{session.role}</p>
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        <div><div className="eyebrow">BUSINESS INTELLIGENCE / {session.email}</div><h1>Sales reports</h1><p className="subtle">Revenue, order performance, payment mix and popular menu items for this branch.</p></div>
        <LogoutButton />
      </header>
      <ReportsConsole />
    </main>
  </div>;
}
