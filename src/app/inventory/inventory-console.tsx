"use client";

import { useCallback, useEffect, useState } from "react";
import RecipeEditor from "./recipe-editor";

type Ingredient = { id: string; name: string; unit: string; onHand: string | number; reorderLevel: string | number };
type Movement = { id: string; type: string; quantity: string | number; reason: string | null; createdAt: string; ingredient: { name: string; unit: string } };
export default function InventoryConsole() {
  const [items, setItems] = useState<Ingredient[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("kg");
  const [openingStock, setOpeningStock] = useState("0");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [selected, setSelected] = useState("");
  const [direction, setDirection] = useState<"IN" | "OUT">("IN");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [inventoryResponse, movementResponse] = await Promise.all([
      fetch("/api/inventory", { cache: "no-store" }),
      fetch("/api/inventory/adjust", { cache: "no-store" })
    ]);
    const [data, movementData] = await Promise.all([inventoryResponse.json(), movementResponse.json()]);
    if (!inventoryResponse.ok || !movementResponse.ok) throw new Error(data.error || movementData.error || "Unable to load inventory.");
    setItems(data.ingredients);
    setMovements(movementData.movements);
    setSelected(current => current || data.ingredients[0]?.id || "");
  }, []);
  useEffect(() => { void refresh().catch(e => setError(e instanceof Error ? e.message : "Unable to load inventory.")); }, [refresh]);

  async function submit(path: string, payload: unknown) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed.");
      await refresh(); setNotice("Inventory updated successfully.");
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Request failed."); return false; }
    finally { setBusy(false); }
  }

  async function addIngredient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await submit("/api/inventory", { name, unit, openingStock: Number(openingStock), reorderLevel: Number(reorderLevel) })) {
      setName(""); setOpeningStock("0"); setReorderLevel("0");
    }
  }
  async function adjustStock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await submit("/api/inventory/adjust", { ingredientId: selected, direction, quantity: Number(quantity), reason })) {
      setQuantity(""); setReason("");
    }
  }

  return <section>
    {error && <p className="login-error" role="alert">{error}</p>}
    {notice && <p className="inventory-notice" role="status">{notice}</p>}
    <div className="inventory-grid">
      <form className="panel inventory-form" onSubmit={addIngredient}>
        <h2 className="section-title">Add ingredient</h2>
        <label>Ingredient name<input required minLength={2} maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Cooking oil"/></label>
        <label>Unit<input required maxLength={24} value={unit} onChange={e => setUnit(e.target.value)} placeholder="kg, litre, pcs"/></label>
        <label>Opening stock<input type="number" min="0" step="0.001" value={openingStock} onChange={e => setOpeningStock(e.target.value)}/></label>
        <label>Low-stock threshold<input type="number" min="0" step="0.001" value={reorderLevel} onChange={e => setReorderLevel(e.target.value)}/></label>
        <button className="kitchen-action" disabled={busy}>Save ingredient</button>
      </form>
      <form className="panel inventory-form" onSubmit={adjustStock}>
        <h2 className="section-title">Stock movement</h2>
        <label>Ingredient<select required value={selected} onChange={e => setSelected(e.target.value)}><option value="">Choose ingredient</option>{items.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Movement<select value={direction} onChange={e => setDirection(e.target.value as "IN" | "OUT")}><option value="IN">Stock received</option><option value="OUT">Stock issued / wastage</option></select></label>
        <label>Quantity<input required type="number" min="0.001" step="0.001" value={quantity} onChange={e => setQuantity(e.target.value)}/></label>
        <label>Reason<input required minLength={3} maxLength={250} value={reason} onChange={e => setReason(e.target.value)} placeholder="Supplier delivery, wastage…"/></label>
        <button className="kitchen-action" disabled={busy || !selected}>Record movement</button>
      </form>
    </div>
    <div style={{ marginTop: 16 }}><RecipeEditor /></div>
    <div className="panel inventory-table">
      <h2 className="section-title">Current stock</h2>
      {items.length === 0 ? <p className="subtle">No ingredients added for this branch yet.</p> : <div className="table-scroll"><table><thead><tr><th>Ingredient</th><th>On hand</th><th>Unit</th><th>Reorder at</th><th>Level</th></tr></thead><tbody>{items.map(item => {
        const low = Number(item.onHand) <= Number(item.reorderLevel);
        return <tr key={item.id}><td>{item.name}</td><td>{Number(item.onHand).toLocaleString()}</td><td>{item.unit}</td><td>{Number(item.reorderLevel).toLocaleString()}</td><td><span className={low ? "stock-low" : "stock-ok"}>{low ? "LOW STOCK" : "IN STOCK"}</span></td></tr>;
      })}</tbody></table></div>}
    </div>
    <div className="panel inventory-table" style={{ marginTop: 16 }}>
      <h2 className="section-title">Recent stock movements</h2>
      {!movements.length ? <p className="subtle">No stock movements have been recorded yet.</p> : <div className="table-scroll"><table><thead><tr><th>Ingredient</th><th>Movement</th><th>Quantity</th><th>Reason</th><th>Recorded</th></tr></thead><tbody>{movements.slice(0, 20).map(movement => <tr key={movement.id}><td>{movement.ingredient.name}</td><td>{movement.type}</td><td>{Number(movement.quantity).toLocaleString()} {movement.ingredient.unit}</td><td>{movement.reason || "—"}</td><td>{new Date(movement.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div>}
    </div>
  </section>;
}
