"use client";

import { useEffect, useState } from "react";

type MenuItem = { id: string; name: string };
type Ingredient = { id: string; name: string; unit: string; onHand: number | string };
type RecipeLine = { ingredientId: string; quantity: string };
export default function RecipeEditor() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [menuItemId, setMenuItemId] = useState("");
  const [lines, setLines] = useState<RecipeLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void Promise.all([
      fetch("/api/menu", { cache: "no-store" }).then(r => r.json()),
      fetch("/api/inventory", { cache: "no-store" }).then(r => r.json())
    ]).then(([menuData, inventoryData]) => {
      setMenu(menuData.items ?? []);
      setIngredients(inventoryData.ingredients ?? []);
    }).catch(() => setError("Unable to load menu and ingredients.")).finally(() => setLoading(false));
  }, []);

  async function loadRecipe(id: string) {
    setMenuItemId(id); setLines([]); setError(""); setNotice("");
    if (!id) return;
    try {
      const response = await fetch(`/api/recipes?menuItemId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load recipe.");
      setLines((data.menuItem.recipe?.ingredients ?? []).map((line: { ingredientId: string; quantity: string | number }) => ({
        ingredientId: line.ingredientId, quantity: String(line.quantity)
      })));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load recipe."); }
  }

  function updateLine(index: number, field: keyof RecipeLine, value: string) {
    setLines(current => current.map((line, i) => i === index ? { ...line, [field]: value } : line));
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/recipes", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuItemId, ingredients: lines.map(line => ({ ingredientId: line.ingredientId, quantity: Number(line.quantity) })) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save recipe.");
      setNotice("Recipe saved. Stock will be deducted when the kitchen starts preparation.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save recipe."); }
    finally { setBusy(false); }
  }

  return <form className="panel inventory-form recipe-editor" onSubmit={save}>
    <div><span className="eyebrow">PRODUCTION CONTROL</span><h2 className="section-title" style={{ marginTop: 7 }}>Menu recipes</h2><p className="subtle">Define ingredient quantities per one menu item. Stock is consumed when an order moves to preparation.</p></div>
    {error && <p className="login-error" role="alert">{error}</p>}
    {notice && <p className="inventory-notice" role="status">{notice}</p>}
    {loading ? <p className="subtle">Loading menu and ingredients…</p> : <>
      <label>Menu item<select required value={menuItemId} onChange={event => void loadRecipe(event.target.value)}><option value="">Choose menu item</option>{menu.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {!ingredients.length ? <p className="subtle">Add ingredients to inventory before creating recipes.</p> : <>
        <div className="recipe-lines-head"><strong>Ingredients per serving</strong><button type="button" className="logout-button" onClick={() => setLines(current => [...current, { ingredientId: "", quantity: "1" }])} disabled={!menuItemId}>Add ingredient</button></div>
        {lines.map((line, index) => <div className="recipe-line" key={index}>
          <select aria-label={`Ingredient ${index + 1}`} required value={line.ingredientId} onChange={event => updateLine(index, "ingredientId", event.target.value)}>
            <option value="">Choose ingredient</option>{ingredients.map(item => <option key={item.id} value={item.id}>{item.name} ({item.unit})</option>)}
          </select>
          <input aria-label={`Quantity for ingredient ${index + 1}`} type="number" min="0.001" max="1000000" step="0.001" required value={line.quantity} onChange={event => updateLine(index, "quantity", event.target.value)} />
          <button type="button" className="logout-button" aria-label="Remove ingredient" onClick={() => setLines(current => current.filter((_, i) => i !== index))}>Remove</button>
        </div>)}
      </>}
      <button className="kitchen-action" disabled={busy || !menuItemId}>{busy ? "Saving recipe…" : "Save recipe"}</button>
    </>}
  </form>;
}
