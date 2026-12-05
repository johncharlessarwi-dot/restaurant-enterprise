const metrics = [
  { label: "Today's revenue", value: "TZS 0", note: "Live totals appear after payment integration" },
  { label: "Active orders", value: "0", note: "Orders across your branches" },
  { label: "Available tables", value: "0", note: "Table service overview" },
  { label: "Low-stock items", value: "0", note: "Inventory alerts" }
];

const navigation = ["Overview", "Orders & POS", "Kitchen display", "Tables & reservations", "Menu management", "Inventory", "Suppliers", "Payments & receipts", "Reports", "Team & access", "Settings"];

export default function Home() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">RESTAURANT <span>ENTERPRISE</span></div>
        <p className="subtle" style={{fontSize:11,marginTop:8}}>OPERATIONS PLATFORM</p>
        <nav>
          <div className="nav-label">WORKSPACE</div>
          {navigation.map((item, index) => <a key={item} className={`nav-link ${index===0?"active":""}`} href="#workspace">{item}</a>)}
          <div className="nav-label">SYSTEM</div>
          <a className="nav-link" href="#access">Help & documentation</a>
        </nav>
        <div className="panel" style={{marginTop:30,padding:14}}>
          <div className="eyebrow">Workspace</div>
          <p style={{fontSize:13,fontWeight:700,margin:"9px 0 4px"}}>Demo organization</p>
          <p className="subtle" style={{fontSize:11,margin:0}}>Head office · Tanzania</p>
        </div>
      </aside>
      <main className="main" id="workspace">
        <header className="topbar">
          <div><div className="eyebrow">Operations / Overview</div><h1>Good morning, Admin</h1><p className="subtle">Your restaurant operations at a glance.</p></div>
          <div className="pill">● SYSTEM FOUNDATION</div>
        </header>
        <section className="grid-cards">
          {metrics.map((item) => <article className="panel" key={item.label}><div className="metric-label">{item.label}</div><div className="metric-value">{item.value}</div><div className="metric-note">{item.note}</div></article>)}
        </section>
        <section className="panel" style={{marginBottom:18}}>
          <div className="topbar" style={{marginBottom:18}}>
            <div><h2 className="section-title">Operations snapshot</h2><p className="subtle" style={{margin:0}}>Live operational data will populate when the database and workflows are connected.</p></div>
            <span className="status">Foundation ready</span>
          </div>
          <div className="table-row head"><span>MODULE</span><span>STATUS</span><span>ACCESS</span><span>PHASE</span></div>
          {[
            ["User access & roles","Planned","Admin / Waiter / Cashier","01"],
            ["Menu & order workflow","Planned","Admin / Waiter","02"],
            ["Payments & receipts","Planned","Cashier","03"],
            ["Inventory & reports","Planned","Admin","04"]
          ].map(row=><div className="table-row" key={row[0]}>{row.map((cell)=><span key={cell}>{cell}</span>)}</div>)}
        </section>
        <section className="panel" id="access">
          <div className="eyebrow">Built for restaurant teams</div>
          <h2 className="section-title" style={{fontSize:20,marginTop:10}}>One platform. Clear accountability.</h2>
          <p className="subtle" style={{maxWidth:760}}>The system foundation follows the supplied requirements: administrators manage users and menus, waiters capture and update orders, and cashiers verify payments and issue receipts. Enterprise branch controls and audit history are being added without exposing private operational data.</p>
        </section>
        <footer className="subtle" style={{padding:"24px 2px",fontSize:11}}>Restaurant Enterprise RMS · Public source code · Not yet approved for live financial processing</footer>
      </main>
    </div>
  );
}
