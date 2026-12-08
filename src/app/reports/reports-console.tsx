"use client";

import { useCallback, useEffect, useState } from "react";

type ReportData = {
  range: { from: string; to: string };
  summary: { revenue: number; paidTransactions: number; orders: number; completedOrders: number; averageOrderValue: number; outOfStockIngredients: number };
  daily: { date: string; revenue: number; orders: number }[];
  paymentMethods: { method: string; amount: number }[];
  popularItems: { name: string; quantity: number; sales: number }[];
};

const dayInput = (date: Date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};
const money = (amount: number) => new Intl.NumberFormat("en-TZ", {
  style: "currency", currency: "TZS", maximumFractionDigits: 0
}).format(amount);

export default function ReportsConsole() {
  const today = new Date();
  const [from, setFrom] = useState(dayInput(new Date(today.getTime() - 6 * 86_400_000)));
  const [to, setTo] = useState(dayInput(today));
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const fromDate = new Date(`${from}T00:00:00`);
      const toDate = new Date(`${to}T23:59:59.999`);
      const response = await fetch(`/api/reports?from=${encodeURIComponent(fromDate.toISOString())}&to=${encodeURIComponent(toDate.toISOString())}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to load reports.");
      setData(payload);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load reports.");
    } finally { setLoading(false); }
  }, [from, to]);

  useEffect(() => { void load(); }, [load]);
  const maxRevenue = Math.max(1, ...(data?.daily.map(day => day.revenue) ?? [1]));

  return <section className="reports-workspace">
    <div className="panel reports-filter">
      <div><span className="eyebrow">REPORTING PERIOD</span><p className="subtle">Select a date range of up to 90 days.</p></div>
      <div className="reports-filter-fields">
        <label>From<input type="date" value={from} max={to} onChange={event => setFrom(event.target.value)} /></label>
        <label>To<input type="date" value={to} min={from} onChange={event => setTo(event.target.value)} /></label>
        <button className="kitchen-action" type="button" onClick={() => void load()} disabled={loading}>Refresh report</button>
      </div>
    </div>
    {error && <p className="login-error" role="alert">{error}</p>}
    {loading && <p className="subtle">Loading branch report…</p>}
    {data && <>
      <div className="reports-kpis">
        <article className="panel report-kpi"><span className="eyebrow">SETTLED REVENUE</span><strong>{money(data.summary.revenue)}</strong><span className="subtle">{data.summary.paidTransactions} confirmed payments</span></article>
        <article className="panel report-kpi"><span className="eyebrow">VALID ORDERS</span><strong>{data.summary.orders}</strong><span className="subtle">{data.summary.completedOrders} completed</span></article>
        <article className="panel report-kpi"><span className="eyebrow">AVERAGE ORDER VALUE</span><strong>{money(data.summary.averageOrderValue)}</strong><span className="subtle">Based on non-cancelled orders</span></article>
        <article className="panel report-kpi"><span className="eyebrow">OUT OF STOCK</span><strong>{data.summary.outOfStockIngredients}</strong><span className="subtle">Active ingredients at zero stock</span></article>
      </div>
      <div className="reports-grid">
        <article className="panel report-chart">
          <div className="orders-section-head"><div><h2 className="section-title">Daily settled revenue</h2><p className="subtle">Confirmed PAID and AUTHORIZED payments</p></div></div>
          {!data.daily.length ? <p className="subtle">No activity in this period.</p> :
            <div className="revenue-bars">{data.daily.map(day => <div className="revenue-bar-column" key={day.date} title={`${day.date}: ${money(day.revenue)}`}>
              <strong>{day.revenue ? money(day.revenue) : "—"}</strong>
              <div className="revenue-bar-track"><span style={{ height: `${Math.max(3, day.revenue / maxRevenue * 100)}%` }} /></div>
              <small>{new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(`${day.date}T12:00:00`))}</small>
            </div>)}</div>}
        </article>
        <article className="panel">
          <h2 className="section-title">Payment methods</h2>
          {!data.paymentMethods.length ? <p className="subtle">No confirmed payments.</p> : data.paymentMethods.map(item =>
            <div className="report-method" key={item.method}><span>{item.method.replaceAll("_", " ")}</span><strong>{money(item.amount)}</strong></div>)}
        </article>
      </div>
      <article className="panel report-popular">
        <h2 className="section-title">Popular menu items</h2>
        <p className="subtle">Quantity sold and order-line value, excluding cancelled orders.</p>
        {!data.popularItems.length ? <p className="subtle">No menu item sales in this period.</p> :
          <div className="table-scroll"><table><thead><tr><th>MENU ITEM</th><th>QUANTITY SOLD</th><th>LINE SALES</th></tr></thead><tbody>
            {data.popularItems.map(item => <tr key={item.name}><td><strong>{item.name}</strong></td><td>{item.quantity}</td><td>{money(item.sales)}</td></tr>)}
          </tbody></table></div>}
      </article>
    </>}
  </section>;
}
