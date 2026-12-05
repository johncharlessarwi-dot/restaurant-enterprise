"use client";

import { useEffect, useState } from "react";

type Supplier = { id: string; name: string; phone: string | null };
type Ingredient = { id: string; name: string; unit: string; onHand: string | number };
type PurchaseLine = { id: string; ingredientId: string; orderedQuantity: string | number; receivedQuantity: string | number; unitCost: string | number; ingredient: { name: string; unit: string } };
type PurchaseOrder = { id: string; orderNumber: number; status: string; supplier: { name: string }; lines: PurchaseLine[] };

export default function PurchasingConsole() {
  const [suppliers,setSuppliers]=useState<Supplier[]>([]);
  const [ingredients,setIngredients]=useState<Ingredient[]>([]);
  const [orders,setOrders]=useState<PurchaseOrder[]>([]);
  const [supplierName,setSupplierName]=useState("");
  const [supplierPhone,setSupplierPhone]=useState("");
  const [supplierId,setSupplierId]=useState("");
  const [ingredientId,setIngredientId]=useState("");
  const [quantity,setQuantity]=useState("1");
  const [unitCost,setUnitCost]=useState("0");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  async function load() {
    const [s,i,o]=await Promise.all([
      fetch("/api/purchasing/suppliers",{cache:"no-store"}),
      fetch("/api/inventory",{cache:"no-store"}),
      fetch("/api/purchasing/orders",{cache:"no-store"})
    ]);
    const [sd,id,od]=await Promise.all([s.json(),i.json(),o.json()]);
    if(!s.ok||!i.ok||!o.ok) throw new Error(sd.error||id.error||od.error||"Unable to load purchasing data.");
    setSuppliers(sd.suppliers);setIngredients(id.ingredients);setOrders(od.orders);
    setSupplierId(v=>v||sd.suppliers[0]?.id||"");setIngredientId(v=>v||id.ingredients[0]?.id||"");
  }
  useEffect(()=>{void load().catch(e=>setError(e instanceof Error?e.message:"Unable to load purchasing."));},[]);

  async function send(path:string,payload:unknown) {
    setBusy(true);setError("");setNotice("");
    try {
      const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Request failed.");
      await load();setNotice("Saved successfully.");
      return true;
    } catch(e) {setError(e instanceof Error?e.message:"Request failed.");return false;}
    finally {setBusy(false);}
  }
  async function addSupplier(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(await send("/api/purchasing/suppliers",{name:supplierName,phone:supplierPhone||undefined})){setSupplierName("");setSupplierPhone("");}
  }
  async function createOrder(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await send("/api/purchasing/orders",{supplierId,lines:[{ingredientId,quantity:Number(quantity),unitCost:Number(unitCost)}]});
  }
  async function receive(order:PurchaseOrder) {
    const lines=order.lines.map(line=>({lineId:line.id,quantity:Number(line.orderedQuantity)-Number(line.receivedQuantity)})).filter(line=>line.quantity>0);
    if(lines.length) await send("/api/purchasing/orders/receive",{purchaseOrderId:order.id,lines});
  }

  return <section className="purchasing-page">
    {error&&<p className="login-error" role="alert">{error}</p>}
    {notice&&<p className="inventory-notice" role="status">{notice}</p>}
    <div className="inventory-grid">
      <form className="panel inventory-form" onSubmit={addSupplier}>
        <h2 className="section-title">Register supplier</h2>
        <label>Supplier name<input required minLength={2} maxLength={120} value={supplierName} onChange={e=>setSupplierName(e.target.value)} placeholder="Supplier business name"/></label>
        <label>Phone (optional)<input maxLength={32} value={supplierPhone} onChange={e=>setSupplierPhone(e.target.value)} placeholder="+255..."/></label>
        <button className="kitchen-action" disabled={busy}>Save supplier</button>
        <p className="subtle">Suppliers are registered within this active branch.</p>
      </form>
      <form className="panel inventory-form" onSubmit={createOrder}>
        <h2 className="section-title">Create purchase order</h2>
        <label>Supplier<select required value={supplierId} onChange={e=>setSupplierId(e.target.value)}><option value="">Choose supplier</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Ingredient<select required value={ingredientId} onChange={e=>setIngredientId(e.target.value)}><option value="">Choose ingredient</option>{ingredients.map(i=><option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</select></label>
        <label>Quantity<input type="number" min="0.001" step="0.001" required value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
        <label>Unit cost (TZS)<input type="number" min="0" step="0.01" required value={unitCost} onChange={e=>setUnitCost(e.target.value)}/></label>
        <button className="kitchen-action" disabled={busy||!supplierId||!ingredientId}>Create order</button>
      </form>
    </div>
    <div className="panel inventory-table">
      <h2 className="section-title">Purchase orders</h2>
      {orders.length===0?<p className="subtle">No purchase orders for this branch yet.</p>:<div className="table-scroll"><table><thead><tr><th>PO</th><th>Supplier</th><th>Items</th><th>Status</th><th>Action</th></tr></thead><tbody>{orders.map(order=>{
        const receivable=["ORDERED","PARTIALLY_RECEIVED"].includes(order.status)&&order.lines.some(line=>Number(line.receivedQuantity)<Number(line.orderedQuantity));
        return <tr key={order.id}><td>#{order.orderNumber}</td><td>{order.supplier.name}</td><td>{order.lines.map(line=><div key={line.id}>{line.ingredient.name}: {Number(line.receivedQuantity)} / {Number(line.orderedQuantity)} {line.ingredient.unit}</div>)}</td><td>{order.status}</td><td>{receivable?<button className="kitchen-action" disabled={busy} onClick={()=>void receive(order)}>Receive balance</button>:<span className="subtle">—</span>}</td></tr>;
      })}</tbody></table></div>}
    </div>
  </section>;
}
