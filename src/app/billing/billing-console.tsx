"use client";

import { useCallback, useEffect, useState } from "react";

type Payment = { id: string; amount: string | number; method: string; status: string };
type Bill = { id: string; orderNumber: number; status: string; total: string | number; createdAt: string; lines: { id: string; itemName: string; quantity: number; lineTotal: string | number }[]; payments: Payment[] };

export default function BillingConsole() {
  const [orders, setOrders] = useState<Bill[]>([]);
  const [method, setMethod] = useState<Record<string, "CASH" | "CARD" | "MOBILE_MONEY">>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const money = (value: number | string) => new Intl.NumberFormat("en-TZ", { style: "currency", currency: "TZS", maximumFractionDigits: 0 }).format(Number(value));
  const refresh = useCallback(async () => {
    const response = await fetch("/api/orders", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load bills.");
    setOrders(data.orders);
  }, []);
  useEffect(() => {
    void refresh().catch(cause => setError(cause instanceof Error ? cause.message : "Unable to load bills.")).finally(() => setLoading(false));
  }, [refresh]);

  async function recordPayment(order: Bill, due: number) {
    const selectedMethod = method[order.id] ?? "CASH";
    setBusy(order.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id, amount: Number(due.toFixed(2)), method: selectedMethod, idempotencyKey: crypto.randomUUID() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Payment could not be recorded.");
      setNotice(selectedMethod === "CASH" ? `Cash payment recorded for order #${order.orderNumber}.` : `Payment for order #${order.orderNumber} is pending provider verification. Do not treat it as settled.`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payment could not be recorded.");
    } finally {
      setBusy("");
    }
  }

  if (loading) return <div className="panel"><p className="subtle">Loading bills…</p></div>;
  const payable = orders.filter(order => !["CANCELLED", "DRAFT"].includes(order.status));
  return <section className="billing-workspace">
    {error && <p className="login-error" role="alert">{error}</p>}
    {notice && <p className="inventory-notice" role="status">{notice}</p>}
    <div className="orders-section-head"><div><h2 className="section-title">Branch bills</h2><p className="subtle">Amounts are calculated from server-stored order totals and confirmed payments.</p></div><button className="logout-button" type="button" onClick={() => void refresh()}>Refresh bills</button></div>
    {!payable.length ? <div className="panel"><h3 className="section-title">No bills available</h3><p className="subtle">New orders placed by waiters will appear here.</p></div> :
      <div className="billing-grid">{payable.map(order => {
        const confirmed = order.payments.filter(payment => ["PAID", "AUTHORIZED"].includes(payment.status)).reduce((sum, payment) => sum + Number(payment.amount), 0);
        const pending = order.payments.some(payment => payment.status === "PENDING");
        const due = Math.max(0, Number(order.total) - confirmed);
        return <article className="panel bill-card" key={order.id}>
          <div className="orders-section-head"><div><span className="eyebrow">ORDER #{order.orderNumber}</span><h3>{order.status}</h3><p className="subtle">{new Date(order.createdAt).toLocaleString()}</p></div><span className="status">{due === 0 ? "PAID" : pending ? "PAYMENT PENDING" : "OPEN"}</span></div>
          <ul className="ticket-lines">{order.lines.map(line => <li key={line.id}><span>{line.quantity} × {line.itemName}</span><strong>{money(line.lineTotal)}</strong></li>)}</ul>
          <div className="ticket-total"><span>Order total</span><strong>{money(order.total)}</strong></div>
          <div className="bill-balance"><span>Confirmed paid</span><strong>{money(confirmed)}</strong><span>Balance due</span><strong>{money(due)}</strong></div>
          {pending && <p className="subtle" role="status">An external payment is awaiting provider confirmation. Further payment attempts are paused.</p>}
          {due > 0 && !pending && <div className="inventory-form">
            <label>Payment method<select value={method[order.id] ?? "CASH"} onChange={event => setMethod(current => ({ ...current, [order.id]: event.target.value as "CASH" | "CARD" | "MOBILE_MONEY" }))}><option value="CASH">Cash (confirm at till)</option><option value="CARD">Card (provider confirmation required)</option><option value="MOBILE_MONEY">Mobile money (provider confirmation required)</option></select></label>
            <button className="kitchen-action" type="button" disabled={busy === order.id} onClick={() => void recordPayment(order, due)}>{busy === order.id ? "Recording…" : `Record ${money(due)}`}</button>
          </div>}
          {order.payments.length > 0 && <div className="payment-history"><span className="eyebrow">PAYMENT HISTORY</span>{order.payments.map(payment => <p key={payment.id}>{payment.method} · {payment.status} · {money(payment.amount)}</p>)}</div>}
        </article>;
      })}</div>}
  </section>;
}
