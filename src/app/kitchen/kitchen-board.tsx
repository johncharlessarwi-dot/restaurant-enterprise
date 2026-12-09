"use client";

import { useCallback, useEffect, useState } from "react";

type OrderLine = { id: string; itemName: string; quantity: number };
type KitchenOrder = {
  id: string;
  orderNumber: number;
  status: "PLACED" | "ACCEPTED" | "PREPARING" | "READY";
  notes: string | null;
  createdAt: string;
  table: { label: string } | null;
  lines: OrderLine[];
};

const nextStatus: Partial<Record<KitchenOrder["status"], KitchenOrder["status"] | "SERVED">> = {
  PLACED: "ACCEPTED",
  ACCEPTED: "PREPARING",
  PREPARING: "READY"
};

export default function KitchenBoard({ role }: { role: string }) {
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/kitchen/orders", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load kitchen orders.");
    setOrders(data.orders);
    setError("");
  }, []);

  useEffect(() => {
    const load = () => refresh().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Unable to load orders."));
    void load();
    const interval = window.setInterval(load, 20000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  async function advance(order: KitchenOrder) {
    const status = nextStatus[order.status];
    if (!status) return;
    setBusy(order.id);
    setError("");
    try {
      const response = await fetch("/api/orders/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id, expectedStatus: order.status, status })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update order.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update order.");
    } finally {
      setBusy(null);
    }
  }

  const canAdvance = role === "OWNER" || role === "ADMIN" || role === "MANAGER" || role === "KITCHEN" || role === "CHEF";
  return (
    <section>
      <div className="kitchen-toolbar">
        <p className="subtle">Oldest orders appear first. Refresh to load the latest queue.</p>
        <button className="logout-button" onClick={() => void refresh()}>Refresh queue</button>
      </div>
      {error && <p className="login-error" role="alert">{error}</p>}
      {orders.length === 0 ? (
        <div className="panel"><h2 className="section-title">Kitchen is clear</h2><p className="subtle">There are no active preparation orders for this branch.</p></div>
      ) : (
        <div className="kitchen-grid">
          {orders.map(order => (
            <article className="panel kitchen-card" key={order.id}>
              <div className="kitchen-card-head">
                <div><span className="eyebrow">Order #{order.orderNumber}</span><h2>{order.table?.label || "Takeaway"}</h2></div>
                <span className="status">{order.status}</span>
              </div>
              <ul className="kitchen-lines">
                {order.lines.map(line => <li key={line.id}><strong>{line.quantity}×</strong><span>{line.itemName}</span></li>)}
              </ul>
              {order.notes && <p className="kitchen-notes">Note: {order.notes}</p>}
              {canAdvance && nextStatus[order.status] && (
                <button className="kitchen-action" disabled={busy === order.id} onClick={() => void advance(order)}>
                  {busy === order.id ? "Updating…" : `Move to ${nextStatus[order.status]}`}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
