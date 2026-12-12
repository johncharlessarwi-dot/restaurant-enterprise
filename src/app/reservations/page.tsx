import Link from "next/link";
import { redirect } from "next/navigation";import {getSession} from "@/lib/session";import ReservationConsole from "./reservation-console";
export default async function ReservationsPage(){const session=await getSession();if(!session)redirect("/login");return <main className="main"><header className="topbar"><div><div className="eyebrow">TABLE SERVICE</div><h1>Reservations</h1><p className="subtle">Book tables and check availability by date and time.</p></div><Link className="logout-button" href="/">Overview</Link></header><ReservationConsole/></main>}
