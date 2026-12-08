"use client";

import { useCallback, useEffect, useState } from "react";

type DiningTable = { id: string; label: string; capacity: number; isActive?: boolean };
type Reservation = {
  id: string; customerName: string; customerPhone: string; partySize: number;
  startsAt: string; durationMinutes: number; status: string; notes: string | null;
  table: { id: string; label: string; capacity: number } | null;
};

export default function ReservationConsole({ canBook, canManageTables, canUpdate }: {
  canBook: boolean; canManageTables: boolean; canUpdate: boolean;
}) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [partySize, setPartySize] = useState("2");
  const [startsAt, setStartsAt] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("90");
  const [tableId, setTableId] = useState("");
  const [notes, setNotes] = useState("");
  const [tableLabel, setTableLabel] = useState("");
  const [tableCapacity, setTableCapacity] = useState("2");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/reservations", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load reservations.");
    setReservations(data.reservations);
    setTables(data.tables);
  }, []);

  useEffect(() => {
    void refresh().catch(cause => setError(cause instanceof Error ? cause.message : "Unable to load reservations."))
      .finally(() => setLoading(false));
  }, [refresh]);

  async function book(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/reservations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName, customerPhone, partySize: Number(partySize),
          startsAt: new Date(startsAt).toISOString(), durationMinutes: Number(durationMinutes),
          ...(tableId ? { tableId } : {}), ...(notes.trim() ? { notes: notes.trim() } : {})
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Reservation could not be saved.");
      setCustomerName(""); setCustomerPhone(""); setPartySize("2"); setTableId(""); setNotes("");
      setNotice("Reservation successfully created."); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Reservation could not be saved."); }
    finally { setBusy(false); }
  }

  async function addTable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/tables", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: tableLabel, capacity: Number(tableCapacity) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Table could not be created.");
      setTableLabel(""); setNotice("Dining table added."); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Table could not be created."); }
    finally { setBusy(false); }
  }

  async function changeStatus(reservationId: string, status: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/reservations/status", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reservationId, status })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Status could not be changed.");
      setNotice("Reservation status updated."); await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Status could not be changed."); }
    finally { setBusy(false); }
  }

  const dateLabel = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  const nextAction: Record<string, { label: string; status: string }[]> = {
    BOOKED: [{ label: "Check in", status: "CHECKED_IN" }, { label: "Cancel", status: "CANCELLED" }, { label: "No show", status: "NO_SHOW" }],
    CHECKED_IN: [{ label: "Seat guest", status: "SEATED" }, { label: "Cancel", status: "CANCELLED" }],
    SEATED: [{ label: "Complete", status: "COMPLETED" }]
  };

  if (loading) return <section className="panel"><p className="subtle">Loading reservations and tables…</p></section>;

  return <section className="reservation-workspace">
    {error && <p className="login-error" role="alert">{error}</p>}
    {notice && <p className="inventory-notice" role="status">{notice}</p>}
    <div className="reservation-columns">
      {canBook && <article className="panel">
        <span className="eyebrow">GUEST SERVICES</span><h2 className="section-title" style={{ marginTop: 8 }}>Book a table</h2>
        <form className="inventory-form" onSubmit={book}>
          <label>Guest name<input required minLength={2} maxLength={120} value={customerName} onChange={e => setCustomerName(e.target.value)} /></label>
          <label>Phone number<input required minLength={5} maxLength={32} value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} /></label>
          <div className="reservation-form-row">
            <label>Party size<input type="number" min="1" max="40" required value={partySize} onChange={e => setPartySize(e.target.value)} /></label>
            <label>Duration<select value={durationMinutes} onChange={e => setDurationMinutes(e.target.value)}><option value="60">1 hour</option><option value="90">1.5 hours</option><option value="120">2 hours</option><option value="180">3 hours</option><option value="240">4 hours</option></select></label>
          </div>
          <label>Date &amp; time<input type="datetime-local" required value={startsAt} onChange={e => setStartsAt(e.target.value)} /></label>
          <label>Assign table (optional)<select value={tableId} onChange={e => setTableId(e.target.value)}><option value="">Unassigned / allocate later</option>{tables.map(table => <option key={table.id} value={table.id}>{table.label} · {table.capacity} seats</option>)}</select></label>
          <label>Notes<input maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Special requests or occasion" /></label>
          <button className="kitchen-action" disabled={busy || !startsAt}>{busy ? "Saving…" : "Create reservation"}</button>
        </form>
      </article>}
      <article className="panel">
        <span className="eyebrow">FLOOR PLAN DATA</span><h2 className="section-title" style={{ marginTop: 8 }}>Dining tables</h2>
        {!tables.length ? <p className="subtle">No active tables configured for this branch.</p> :
          <div className="table-scroll"><table><thead><tr><th>TABLE</th><th>CAPACITY</th></tr></thead><tbody>{tables.map(table => <tr key={table.id}><td>{table.label}</td><td>{table.capacity} seats</td></tr>)}</tbody></table></div>}
        {canManageTables && <form className="inventory-form table-create-form" onSubmit={addTable}>
          <label>New table label<input required maxLength={40} value={tableLabel} onChange={e => setTableLabel(e.target.value)} placeholder="e.g. T-01" /></label>
          <label>Seats<input required type="number" min="1" max="40" value={tableCapacity} onChange={e => setTableCapacity(e.target.value)} /></label>
          <button className="logout-button" disabled={busy}>Add dining table</button>
        </form>}
      </article>
    </div>
    <article className="panel reservation-list">
      <div className="orders-section-head"><div><h2 className="section-title">Reservation schedule</h2><p className="subtle">Branch reservations, table assignments and guest check-in status.</p></div><button type="button" className="logout-button" onClick={() => void refresh()}>Refresh</button></div>
      {!reservations.length ? <p className="subtle">No reservations found for this branch.</p> :
        <div className="table-scroll"><table><thead><tr><th>GUEST</th><th>DATE &amp; TIME</th><th>PARTY</th><th>TABLE</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>
          {reservations.map(reservation => <tr key={reservation.id}>
            <td><strong>{reservation.customerName}</strong><br /><span className="subtle">{reservation.customerPhone}</span></td>
            <td>{dateLabel(reservation.startsAt)}<br /><span className="subtle">{reservation.durationMinutes} min</span></td>
            <td>{reservation.partySize}</td><td>{reservation.table?.label ?? "Unassigned"}</td><td><span className="status reservation-status">{reservation.status.replaceAll("_", " ")}</span></td>
            <td><div className="reservation-actions">{canUpdate && (nextAction[reservation.status] ?? []).map(action => <button key={action.status} type="button" className="logout-button" disabled={busy} onClick={() => void changeStatus(reservation.id, action.status)}>{action.label}</button>)}</div></td>
          </tr>)}
        </tbody></table></div>}
    </article>
  </section>;
}
