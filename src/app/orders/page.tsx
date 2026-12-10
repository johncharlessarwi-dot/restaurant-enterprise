import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import OrderConsole from "./order-console";
export default async function OrdersPage(){const session=await getSession();if(!session)redirect("/login");return <main className="main"><header className="topbar"><div><div className="eyebrow">WAITER · POS</div><h1>Orders & point of sale</h1><p className="subtle">Create table or takeaway orders and send them to the kitchen.</p></div><Link className="logout-button" href="/">Overview</Link></header><OrderConsole branchId={session.branchId}/></main>}
