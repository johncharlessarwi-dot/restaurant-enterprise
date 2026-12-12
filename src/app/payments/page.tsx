import Link from "next/link";
import{redirect}from"next/navigation";import{getSession}from"@/lib/session";import PaymentConsole from"./payment-console";
export default async function PaymentsPage(){const session=await getSession();if(!session)redirect("/login");return <main className="main"><header className="topbar"><div><div className="eyebrow">CASHIER</div><h1>Billing & payments</h1><p className="subtle">Record cash, card and mobile money payment attempts and issue receipts for settled cash.</p></div><Link className="logout-button" href="/">Overview</Link></header><PaymentConsole/></main>}
