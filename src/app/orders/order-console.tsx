"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type MenuItem = { id: string; name: string; description: string | null; category: string; price: string | number };
type OrderLine = { id: string; itemName: string; quantity: number; lineTotal: string | number };
type DiningTable = { id: string; label: string; capacity: number };
type Order = { id: string; orderNumber: number; status: string; total: string | number; tableId: string | null; createdAt: string; lines: OrderLine[] };

export default function OrderConsole({ branchId, canCreate }: { branchId: string; canCreate: boolean }) {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [tableId, setTableId] = useState("");
  const [category, setCategory] = useState("All");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const [menuResponse, orderResponse, tableResponse] = await Promise.all([
      fetch("/api/menu", { cache: "no-store" }),
      fetch("/api/orders", { cache: "no-store" }),
      fetch("/api/tables", { cache: "no-store" })
    ]);
    const [menuData, orderData, tableData] = await Promise.all([
      menuResponse.json(), orderResponse.json(), tableResponse.json()
    ]);
    if (!menuResponse.ok || !orderResponse.ok || !tableResponse.ok) {
      throw new Error(menuData.error || orderData.error || tableData.error || "Unable to load restaurant data.");
    }
    setMenu(menuData.items);
    setOrders(orderData.orders);
    setTables(tableData.tables.filter((table: DiningTable & { isActive?: boolean }) => table.isActive !== false));
  }, []);

  useEffect(() => {
    void refresh().catch(cause => setError(cause instanceof Error ? cause.message : "Unable to load orders."))
      .finally(() => setLoading(false));
  }, [refresh]);

  const categories = useMemo(() => ["All", ...Array.from(new Set(menu.map(item => item.category)))], [menu]);
  const visibleMenu = category === "All" ? menu : menu.filter(item => item.category === category);
  const selectedItems = menu.filter(item => (quantities[item.id] ?? 0) > 0);
  const total = selectedItems.reduce((sum, item) => sum + Number(item.price) * quantities[item.id], 0);
  const money = (amount: number | string) => new Intl.NumberFormat("en-TZ", { style: "currency", currency: "TZS", maximumFractionDigits: 0 }).format(Number(amount));

  function changeQuantity(id: string, amount: number) {
    setQuantities(current => {
      const next = Math.max(0, Math.min(500, (current[id] ?? 0) + amount));
      return { ...current, [id]: next };
    });
  }

  async function placeOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedItems.length) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          ...(tableId.trim() ? { tableId: tableId.trim() } : {}),
          notes: notes.trim() || undefined,
          lines: selectedItems.map(item => ({ menuItemId: item.id, quantity: quantities[item.id] }))
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Order could not be placed.");
      setQuantities({}); setNotes(""); setTableId("");
      setNotice(`Order #${data.order.orderNumber} was sent to the kitchen.`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Order could not be placed.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="panel"><p className="subtle">Loading branch menu and orders…</p></div>;

  return (
    <section className="orders-layout">
      <div className="orders-main">
        {error && <p className="login-error" role="alert">{error}</p>}
        {notice && <p className="inventory-notice" role="status">{notice}</p>}
        <div className="orders-section-head"><div><h2 className="section-title">Available menu</h2><p className="subtle">Prices are loaded from the server menu. Select quantities to build an order.</p></div><span className="status">{menu.length} available items</span></div>
        <div className="category-tabs" aria-label="Menu categories">
          {categories.map(value => <button key={value} type="button" className={category === value ? "category-tab active" : "category-tab"} onClick={() => setCategory(value)}>{value}</button>)}
        </div>
        {!menu.length ? <div className="panel"><h3 className="section-title">No menu items yet</h3><p className="subtle">A manager must add available menu items before waiters can create orders.</p></div> :
          <div className="menu-grid">{visibleMenu.map(item => <article className="panel menu-card" key={item.id}>
            <div><span className="eyebrow">{item.category}</span><h3>{item.name}</h3>{item.description && <p className="subtle">{item.description}</p>}</div>
            <div className="menu-card-foot"><strong>{money(item.price)}</strong>
              {canCreate && <div className="quantity-control"><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => changeQuantity(item.id, -1)} disabled={!quantities[item.id]}>−</button><span>{quantities[item.id] ?? 0}</span><button type="button" aria-label={`Add one ${item.name}`} onClick={() => changeQuantity(item.id, 1)}>+</button></div>}
            </div>
          </article>)}</div>}
      </div>
      <aside className="panel order-summary">
        <span className="eyebrow">CURRENT TICKET</span><h2 className="section-title" style={{ fontSize: 20, marginTop: 9 }}>New order</h2>
        {selectedItems.length ? <ul className="ticket-lines">{selectedItems.map(item => <li key={item.id}><span>{quantities[item.id]} × {item.name}</span><strong>{money(Number(item.price) * quantities[item.id])}</strong></li>)}</ul> : <p className="subtle">Your ticket is empty. Add items from the menu.</p>}
        <div className="ticket-total"><span>Estimated total</span><strong>{money(total)}</strong></div>
        {canCreate ? <form className="inventory-form" onSubmit={placeOrder}>
          <label>Dining table<select value={tableId} onChange={event => setTableId(event.target.value)}><option value="">Takeaway / no table</option>{tables.map(table => <option key={table.id} value={table.id}>{table.label} · {table.capacity} seats</option>)}</select></label>
          <label>Kitchen notes<input value={notes} onChange={event => setNotes(event.target.value)} maxLength={1000} placeholder="Allergy or preparation notes" /></label>
          <button className="kitchen-action" disabled={busy || !selectedItems.length}>{busy ? "Sending order…" : "Send order to kitchen"}</button>
        </form> : <p className="subtle">Your role can view orders but cannot create them.</p>}
      </aside>
      <div className="panel recent-orders">
        <div className="orders-section-head"><div><h2 className="section-title">Recent branch orders</h2><p className="subtle">Latest orders visible to your assigned role.</p></div><button type="button" className="logout-button" onClick={() => void refresh()}>Refresh</button></div>
        {!orders.length ? <p className="subtle">No orders have been placed in this branch yet.</p> : <div className="table-scroll"><table><thead><tr><th>Order</th><th>Items</th><th>Total</th><th>Status</th><th>Created</th></tr></thead><tbody>{orders.slice(0, 12).map(order => <tr key={order.id}><td>#{order.orderNumber}</td><td>{order.lines.map(line => `${line.quantity}× ${line.itemName}`).join(", ")}</td><td>{money(order.total)}</td><td><span className="status">{order.status}</span></td><td>{new Date(order.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div>}
      </div>
    </section>
  );
}
