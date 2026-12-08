import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { hasPermission, type Role } from "@/lib/access-control";
import LogoutButton from "../logout-button";
import ReservationConsole from "./reservation-console";

export const dynamic = "force-dynamic";

export default async function ReservationsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const role = session.role as Role;
  if (!hasPermission(role, "orders:view")) redirect("/");
  return <div className="shell">
    <aside className="sidebar">
      <Link className="brand" href="/">RESTAURANT <span>ENTERPRISE</span></Link>
      <p className="subtle" style={{ fontSize: 11, marginTop: 8 }}>OPERATIONS PLATFORM</p>
      <nav>
        <div className="nav-label">WORKSPACE</div>
        <Link className="nav-link" href="/">Overview</Link>
        <Link className="nav-link" href="/orders">Orders &amp; POS</Link>
        <Link className="nav-link active" href="/reservations">Tables &amp; reservations</Link>
        <Link className="nav-link" href="/kitchen">Kitchen display</Link>
        <Link className="nav-link" href="/inventory">Inventory</Link>
        <Link className="nav-link" href="/purchasing">Suppliers &amp; purchasing</Link>
        <Link className="nav-link" href="/billing">Payments &amp; receipts</Link>
      </nav>
      <div className="panel" style={{ marginTop: 30, padding: 14 }}>
        <div className="eyebrow">Active branch</div>
        <p style={{ fontSize: 13, fontWeight: 700, margin: "9px 0 4px" }}>{session.name}</p>
        <p className="subtle" style={{ fontSize: 11, margin: 0 }}>{session.role}</p>
      </div>
    </aside>
    <main className="main">
      <header className="topbar">
        <div><div className="eyebrow">GUEST EXPERIENCE / {session.email}</div><h1>Tables &amp; reservations</h1><p className="subtle">Manage guest bookings, table capacity, check-ins and seating lifecycle for this branch.</p></div>
        <LogoutButton />
      </header>
      <ReservationConsole
        canBook={hasPermission(role, "orders:create")}
        canManageTables={hasPermission(role, "tables:manage")}
        canUpdate={hasPermission(role, "orders:update")}
      />
    </main>
  </div>;
}
