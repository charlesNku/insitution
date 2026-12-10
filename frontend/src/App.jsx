import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  Activity, ArrowLeftRight, ArrowUpRight, Boxes, Building2, Check,
  ChevronDown, CircleHelp, ClipboardList, Download, FileSpreadsheet, FileText, Laptop,
  LogOut, Menu, Plus, Search, Settings2, ShieldCheck, Users, Wrench, X,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { QRCodeSVG } from "qrcode.react";
import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";
import api, { errorMessage } from "./api.js";

const readUser = () => {
  try { return JSON.parse(sessionStorage.getItem("asset-tracker-user") || "null"); }
  catch { return null; }
};

const navItems = [
  { to: "/", label: "Overview", icon: Activity },
  { to: "/assets", label: "Asset register", icon: Boxes },
  { to: "/maintenance", label: "Maintenance", icon: Wrench },
  { to: "/departments", label: "Departments", icon: Building2 },
  { to: "/users", label: "User accounts", icon: Users, admin: true },
];

function App() {
  const [user, setUser] = useState(readUser);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const expire = () => { setUser(null); navigate("/login"); };
    window.addEventListener("asset-tracker-session-expired", expire);
    return () => window.removeEventListener("asset-tracker-session-expired", expire);
  }, [navigate]);

  const signOut = () => {
    sessionStorage.removeItem("asset-tracker-token");
    sessionStorage.removeItem("asset-tracker-user");
    setUser(null);
    navigate("/login");
  };
  const title = navItems.find((item) => item.to === location.pathname)?.label || "Asset register";

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login onLogin={(nextUser) => setUser(nextUser)} />} />
      <Route path="*" element={user ? (
        <div className="min-h-screen bg-canvas lg:flex">
          <aside className={`${mobileOpen ? "fixed inset-0 z-30 flex" : "hidden"} lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[250px] lg:flex-col lg:border-r lg:border-slate-200/80 lg:bg-white`}>
            {mobileOpen && <button className="fixed inset-0 bg-slate-950/25 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
            <div className="relative flex h-full w-[260px] flex-col bg-white px-5 py-6 lg:w-full">
              <Link to="/" className="mb-9 flex items-center gap-3 px-1">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-600 text-white"><Boxes size={21} /></span>
                <span><span className="block text-[15px] font-bold tracking-tight text-ink">Asset Ledger</span><span className="text-[11px] font-medium text-muted">PUBLIC INSTITUTION</span></span>
                <button className="ml-auto lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18} /></button>
              </Link>
              <p className="mb-3 px-2 text-[10px] font-bold uppercase tracking-[.13em] text-slate-400">Workspace</p>
              <nav className="space-y-1">
                {navItems.filter((item) => !item.admin || user.role === "Administrator").map(({ to, label, icon: Icon }) => (
                  <NavLink key={to} to={to} onClick={() => setMobileOpen(false)} end={to === "/"} className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}>
                    <Icon size={18} strokeWidth={1.8} />{label}
                    {label === "Maintenance" && <span className="ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Track</span>}
                  </NavLink>
                ))}
              </nav>
              <div className="mt-auto rounded-2xl bg-[#f3f8f6] p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink"><ShieldCheck size={16} className="text-teal-600" />Accountability first</div>
                <p className="text-xs leading-5 text-muted">A reliable record for every institutional asset, transfer, and service event.</p>
              </div>
              <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
                <div className="grid h-9 w-9 place-items-center rounded-full bg-teal-100 text-xs font-bold text-teal-700">{initials(user.fullName)}</div>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-ink">{user.fullName}</p><p className="text-xs text-muted">{user.role}</p></div>
                <button onClick={signOut} className="rounded-lg p-2 text-muted hover:bg-slate-100 hover:text-ink" title="Sign out"><LogOut size={17} /></button>
              </div>
            </div>
          </aside>
          <main className="min-w-0 flex-1">
            <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur md:px-8">
              <div className="flex items-center gap-3">
                <button className="rounded-lg p-2 text-muted hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
                <div><p className="text-[11px] font-medium text-slate-400">Institutional asset management</p><h1 className="text-lg font-bold tracking-tight text-ink">{title}</h1></div>
              </div>
              <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-muted sm:flex"><span className="h-2 w-2 rounded-full bg-emerald-500" />System operational</div>
            </header>
            <div className="mx-auto max-w-[1440px] px-5 py-7 md:px-8 md:py-9">
              <Routes>
                <Route path="/" element={<Dashboard user={user} />} />
                <Route path="/assets" element={<Assets user={user} />} />
                <Route path="/maintenance" element={<Maintenance user={user} />} />
                <Route path="/departments" element={<Departments user={user} />} />
                <Route path="/users" element={user.role === "Administrator" ? <UsersPage /> : <Navigate to="/" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </main>
        </div>
      ) : <Navigate to="/login" replace />} />
    </Routes>
  );
}

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const { data } = await api.post("/auth/login", { email, password });
      sessionStorage.setItem("asset-tracker-token", data.token);
      sessionStorage.setItem("asset-tracker-user", JSON.stringify(data.user));
      onLogin(data.user); navigate("/");
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setBusy(false); }
  }
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden overflow-hidden bg-[#123a3c] px-14 py-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-36 -top-32 h-[440px] w-[440px] rounded-full border border-white/10" /><div className="absolute -right-16 -top-12 h-[280px] w-[280px] rounded-full border border-white/10" />
        <div className="relative flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10"><Boxes size={21} /></span><span className="font-bold">Asset Ledger</span></div>
        <div className="relative max-w-[540px] pb-10"><div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-teal-100"><ShieldCheck size={14} />Transparent. Accountable. Secure.</div><h1 className="text-5xl font-semibold leading-[1.12] tracking-tight">Every asset.<br />Accounted for.</h1><p className="mt-5 max-w-md text-sm leading-6 text-teal-50/75">A central record of institutional assets, their condition, location, custodians, and complete movement history.</p></div>
        <p className="relative text-xs text-teal-50/55">Secure access for authorized institution personnel</p>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-[390px]">
          <div className="mb-9 flex items-center gap-3 lg:hidden"><span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-600 text-white"><Boxes size={21} /></span><b className="text-ink">Asset Ledger</b></div>
          <p className="text-sm font-semibold text-teal-700">WELCOME BACK</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">Sign in to your account</h2><p className="mt-2 text-sm text-muted">Use the credentials provided by your system administrator.</p>
          {error && <div role="alert" className="mt-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          <label className="mt-7 block text-sm font-semibold text-ink">Institution email<input className="input mt-2" autoComplete="username" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@institution.gov" /></label>
          <label className="mt-5 block text-sm font-semibold text-ink">Password<input className="input mt-2" autoComplete="current-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" /></label>
          <button disabled={busy} className="button-primary mt-7 w-full">{busy ? "Signing in..." : "Sign in securely"}</button>
          <p className="mt-7 flex items-center justify-center gap-2 text-xs text-slate-400"><ShieldCheck size={14} />Protected with role-based access</p>
        </form>
      </section>
    </div>
  );
}

function Dashboard({ user }) {
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const [summaryResponse, assetResponse, notificationResponse] = await Promise.all([api.get("/reports/summary"), api.get("/assets"), api.get("/notifications")]);
      setSummary(summaryResponse.data); setRecent(assetResponse.data.slice(0, 5)); setNotifications(notificationResponse.data); setError("");
    } catch (requestError) { setError(errorMessage(requestError)); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const distribution = summary?.assetsByCondition || [];
  const palette = ["#0f766e", "#6db3a8", "#e7a74f", "#dc7466"];
  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm text-muted">Welcome back, {user.fullName.split(" ")[0]}</p><h2 className="mt-1 text-[26px] font-bold tracking-tight text-ink">Institution overview</h2><p className="mt-1 text-sm text-muted">A current snapshot of your institution's asset portfolio.</p></div><div className="flex gap-2"><button onClick={() => exportPDF(summary)} disabled={!summary} className="button-secondary"><FileText size={16} />Export report</button><button onClick={() => exportExcel(summary)} disabled={!summary} className="button-secondary"><FileSpreadsheet size={16} />Export Excel</button></div></div>
      {error && <ErrorBanner message={error} onRetry={refresh} />}
      {!summary ? <Loading /> : <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Total assets" value={summary.totalAssets} icon={Boxes} tone="teal" caption="In the institutional register" />
          <StatCard title="Available" value={summary.availableAssets} icon={Check} tone="green" caption="Ready to be assigned" />
          <StatCard title="Assigned" value={summary.assignedAssets} icon={ArrowUpRight} tone="blue" caption="Currently in active use" />
          <StatCard title="Open maintenance" value={summary.openMaintenance} icon={Wrench} tone="amber" caption="Service actions to follow up" />
        </div>
        <div className="grid gap-5 xl:grid-cols-[1.35fr_.85fr]">
          <section className="panel p-5 md:p-6"><div className="mb-5 flex items-center justify-between"><div><h3 className="font-bold text-ink">Assets by category</h3><p className="mt-1 text-xs text-muted">Registered equipment grouped by type</p></div><span className="rounded-lg bg-teal-50 p-2 text-teal-700"><ClipboardList size={17} /></span></div>
            {summary.assetsByCategory.length ? <div className="h-[270px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={summary.assetsByCategory} margin={{ top: 8, right: 12, left: -20, bottom: 8 }}><CartesianGrid vertical={false} stroke="#edf1f0" /><XAxis dataKey="category" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#829195" }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#829195" }} /><Tooltip cursor={{ fill: "#f3f8f6" }} /><Bar dataKey="count" fill="#14877e" radius={[6, 6, 0, 0]} maxBarSize={42} /></BarChart></ResponsiveContainer></div> : <EmptyState title="No assets registered" body="Create an asset record to see category analytics." />}</section>
          <section className="panel p-5 md:p-6"><div className="mb-3"><h3 className="font-bold text-ink">Asset condition</h3><p className="mt-1 text-xs text-muted">Condition reported across the portfolio</p></div>
            {distribution.length ? <><div className="h-[225px]"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={distribution} dataKey="count" nameKey="condition" innerRadius={62} outerRadius={88} paddingAngle={4} stroke="none">{distribution.map((item, index) => <Cell key={item.condition} fill={palette[index % palette.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div><div className="space-y-2">{distribution.map((item, index) => <div key={item.condition} className="flex items-center justify-between text-xs"><span className="flex items-center gap-2 text-muted"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: palette[index % palette.length] }} />{item.condition}</span><b className="text-ink">{item.count}</b></div>)}</div></> : <EmptyState title="No condition data yet" body="Condition analytics appear when assets are added." />}
          </section>
        </div>
        <section className="panel overflow-hidden"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 md:px-6"><div><h3 className="font-bold text-ink">Attention needed</h3><p className="mt-1 text-xs text-muted">Upcoming warranties and open service requests</p></div><span className="rounded-lg bg-amber-50 p-2 text-amber-700"><Wrench size={17} /></span></div>{notifications.length ? <div className="divide-y divide-slate-100">{notifications.map((item, index) => <div key={`${item.type}-${index}`} className="flex items-center justify-between gap-4 px-5 py-3.5 md:px-6"><div className="flex min-w-0 items-center gap-3"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.type === "Warranty" ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700"}`}>{item.type === "Warranty" ? <Activity size={16} /> : <Wrench size={16} />}</span><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{item.title}</p><p className="truncate text-xs text-muted">{item.detail}</p></div></div><span className="shrink-0 text-xs text-muted">{formatDate(item.date)}</span></div>)}</div> : <EmptyState title="You're all caught up" body="No upcoming warranty expirations or open service requests." />}</section>
        <section className="panel overflow-hidden"><div className="flex items-center justify-between px-5 py-5 md:px-6"><div><h3 className="font-bold text-ink">Recently registered</h3><p className="mt-1 text-xs text-muted">Latest additions to the asset register</p></div><Link className="text-xs font-semibold text-teal-700 hover:text-teal-800" to="/assets">View all assets →</Link></div>
          {recent.length ? <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Asset</th><th>Category</th><th>Department</th><th>Condition</th><th>Status</th></tr></thead><tbody>{recent.map((asset) => <tr key={asset.id}><td><div className="font-semibold text-ink">{asset.name}</div><div className="mt-0.5 text-xs text-muted">{asset.assetTag}</div></td><td>{asset.category}</td><td>{asset.department?.name || "Unassigned"}</td><td><ConditionBadge value={asset.condition} /></td><td><StatusBadge value={asset.status} /></td></tr>)}</tbody></table></div> : <EmptyState title="Your register is ready" body="Start by adding your institution's first asset." /> }
        </section>
      </>}
    </div>
  );
}

const emptyAsset = { assetTag: "", name: "", category: "", manufacturer: "", model: "", serialNumber: "", condition: "Good", status: "Available", purchasePrice: "0", purchaseDate: "", warrantyExpiry: "", departmentId: "", assignedTo: "", notes: "" };

function Assets({ user }) {
  const [assets, setAssets] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState("");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyAsset);
  const [busy, setBusy] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const canEdit = ["Administrator", "AssetManager"].includes(user.role);
  const load = useCallback(async () => {
    try {
      const [assetResponse, deptResponse] = await Promise.all([api.get("/assets", { params: { search: search || undefined } }), api.get("/departments")]);
      setAssets(assetResponse.data); setDepartments(deptResponse.data); setError("");
    } catch (requestError) { setError(errorMessage(requestError)); }
    finally { setLoading(false); }
  }, [search]);
  useEffect(() => { const timer = setTimeout(load, 250); return () => clearTimeout(timer); }, [load]);
  const startCreate = () => { setForm(emptyAsset); setSelected(null); setModal("edit"); };
  const startEdit = (asset) => { setSelected(asset); setForm({ ...asset, purchasePrice: String(asset.purchasePrice), purchaseDate: dateInput(asset.purchaseDate), warrantyExpiry: dateInput(asset.warrantyExpiry), departmentId: asset.departmentId || "" }); setModal("edit"); };
  async function saveAsset(event) {
    event.preventDefault(); setBusy(true); setError("");
    const payload = { ...form, purchasePrice: Number(form.purchasePrice), departmentId: form.departmentId ? Number(form.departmentId) : null, purchaseDate: form.purchaseDate || null, warrantyExpiry: form.warrantyExpiry || null };
    try { if (selected) await api.put(`/assets/${selected.id}`, payload); else await api.post("/assets", payload); setModal(""); await load(); }
    catch (requestError) { setError(errorMessage(requestError)); }
    finally { setBusy(false); }
  }
  async function deleteAsset(asset) {
    if (!window.confirm(`Permanently remove ${asset.assetTag} from the register?`)) return;
    try { await api.delete(`/assets/${asset.id}`); await load(); }
    catch (requestError) { setError(errorMessage(requestError)); }
  }
  async function transferAsset(event) {
    event.preventDefault(); setBusy(true);
    try { await api.post(`/assets/${selected.id}/transfers`, { toDepartmentId: Number(form.departmentId), notes: form.notes }); setModal(""); await load(); }
    catch (requestError) { setError(errorMessage(requestError)); }
    finally { setBusy(false); }
  }
  async function reportMaintenance(event) {
    event.preventDefault(); setBusy(true);
    try { await api.post(`/assets/${selected.id}/maintenance`, { description: form.description, cost: Number(form.cost || 0) }); setModal(""); await load(); }
    catch (requestError) { setError(errorMessage(requestError)); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm text-muted">A single source of truth for institutional property.</p><h2 className="mt-1 text-[26px] font-bold tracking-tight text-ink">Asset register</h2></div><div className="flex flex-wrap gap-2">
        <button className="button-secondary" onClick={() => setScanOpen(true)}><Search size={16} />Scan QR</button>
        <button className="button-secondary" onClick={() => downloadAssets(assets)}><Download size={16} />Export Excel</button>
        {canEdit && <button className="button-primary" onClick={startCreate}><Plus size={17} />Add asset</button>}
      </div></div>
      {error && <ErrorBanner message={error} onRetry={load} />}
      <section className="panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6"><div><h3 className="font-bold text-ink">Institutional assets <span className="ml-1 text-sm font-medium text-muted">({assets.length})</span></h3></div><div className="relative w-full sm:max-w-[290px]"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} className="input !h-10 !pl-9" placeholder="Search name, tag, or category" /></div></div>
        {loading ? <Loading /> : assets.length ? <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Asset</th><th>Category</th><th>Department / custodian</th><th>Condition</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>{assets.map((asset) => <tr key={asset.id}><td><button className="text-left" onClick={() => { setSelected(asset); setModal("qr"); }}><span className="font-semibold text-ink hover:text-teal-700">{asset.name}</span><span className="mt-0.5 block text-xs text-muted">{asset.assetTag} · {asset.serialNumber || "No serial number"}</span></button></td><td>{asset.category}</td><td><span className="block">{asset.department?.name || "Unassigned"}</span><span className="mt-0.5 block text-xs text-muted">{asset.assignedTo || "No custodian"}</span></td><td><ConditionBadge value={asset.condition} /></td><td><StatusBadge value={asset.status} /></td><td><div className="flex justify-end gap-1">{canEdit && <><button className="icon-button" title="Transfer asset" onClick={() => { setSelected(asset); setForm({ departmentId: "", notes: "" }); setModal("transfer"); }}><ArrowLeftRight size={16} /></button><button className="icon-button" title="Edit asset" onClick={() => startEdit(asset)}><Settings2 size={16} /></button>{user.role === "Administrator" && <button className="icon-button text-rose-500" title="Delete asset" onClick={() => deleteAsset(asset)}><X size={16} /></button>}</>}<button className="icon-button" title="QR label" onClick={() => { setSelected(asset); setModal("qr"); }}><Boxes size={16} /></button><button className="icon-button" title="Report maintenance" onClick={() => { setSelected(asset); setForm({ description: "", cost: "0" }); setModal("maintenance"); }}><Wrench size={16} /></button></div></td></tr>)}</tbody></table></div> : <EmptyState title="No matching assets" body={search ? "Try a different search term." : "Add your first asset to start the institutional register."} />}
      </section>
      {modal === "edit" && <Modal title={selected ? "Update asset record" : "Register new asset"} onClose={() => setModal("")}><form onSubmit={saveAsset} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">{[
          ["Asset tag", "assetTag", "e.g. ICT-2026-001", true], ["Asset name", "name", "e.g. Laptop", true],
          ["Category", "category", "e.g. Computer equipment", true], ["Manufacturer", "manufacturer", "Manufacturer"],
          ["Model", "model", "Model"], ["Serial number", "serialNumber", "Serial number"],
        ].map(([label, key, placeholder, required]) => <label key={key} className="field-label">{label}<input className="input mt-1.5" required={required} value={form[key] || ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} placeholder={placeholder} /></label>)}
          <label className="field-label">Condition<select className="input mt-1.5" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>{["New", "Good", "Fair", "Poor", "Damaged"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="field-label">Status<select className="input mt-1.5" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{["Available", "Assigned", "Maintenance", "Retired", "Lost"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="field-label">Department<select className="input mt-1.5" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}><option value="">Unassigned</option>{departments.map((dept) => <option key={dept.id} value={dept.id}>{dept.name}</option>)}</select></label>
          <label className="field-label">Custodian<input className="input mt-1.5" value={form.assignedTo || ""} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })} placeholder="Responsible employee" /></label>
          <label className="field-label">Purchase price<input className="input mt-1.5" type="number" min="0" step="0.01" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} /></label>
          <label className="field-label">Purchase date<input className="input mt-1.5" type="date" value={form.purchaseDate || ""} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} /></label>
          <label className="field-label">Warranty expiry<input className="input mt-1.5" type="date" value={form.warrantyExpiry || ""} onChange={(e) => setForm({ ...form, warrantyExpiry: e.target.value })} /></label>
        </div><label className="field-label block">Notes<textarea className="input mt-1.5 min-h-20 py-2" value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" className="button-secondary" onClick={() => setModal("")}>Cancel</button><button disabled={busy} className="button-primary">{busy ? "Saving..." : "Save asset"}</button></div>
      </form></Modal>}
      {modal === "transfer" && <Modal title={`Transfer ${selected?.assetTag}`} onClose={() => setModal("")}><form onSubmit={transferAsset} className="space-y-4"><p className="text-sm text-muted">The transfer is recorded in the asset's movement history.</p><label className="field-label block">Destination department<select className="input mt-1.5" required value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}><option value="">Select department</option>{departments.filter((item) => item.id !== selected.departmentId).map((dept) => <option key={dept.id} value={dept.id}>{dept.name}</option>)}</select></label><label className="field-label block">Transfer notes<textarea className="input mt-1.5 min-h-20 py-2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label><div className="flex justify-end gap-2"><button type="button" className="button-secondary" onClick={() => setModal("")}>Cancel</button><button disabled={busy} className="button-primary">{busy ? "Saving..." : "Record transfer"}</button></div></form></Modal>}
      {modal === "maintenance" && <Modal title={`Report service for ${selected?.assetTag}`} onClose={() => setModal("")}><form onSubmit={reportMaintenance} className="space-y-4"><label className="field-label block">Issue / maintenance description<textarea className="input mt-1.5 min-h-24 py-2" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><label className="field-label block">Estimated cost<input className="input mt-1.5" type="number" min="0" step="0.01" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} /></label><div className="flex justify-end gap-2"><button type="button" className="button-secondary" onClick={() => setModal("")}>Cancel</button><button disabled={busy} className="button-primary">{busy ? "Saving..." : "Create service record"}</button></div></form></Modal>}
      {modal === "qr" && <Modal title="Asset identification label" onClose={() => setModal("")}><div className="flex flex-col items-center py-4"><QRCodeSVG id="asset-qr" value={`${window.location.origin}/assets?tag=${encodeURIComponent(selected.assetTag)}`} size={192} level="M" includeMargin /><h3 className="mt-4 text-lg font-bold text-ink">{selected.name}</h3><p className="text-sm text-muted">{selected.assetTag}</p><button className="button-secondary mt-5" onClick={() => printQRCode(selected)}><FileText size={16} />Print QR label</button></div></Modal>}
      {scanOpen && <QRScanner onClose={() => setScanOpen(false)} onScan={(tag) => { setSearch(tag); setScanOpen(false); }} />}
    </div>
  );
}

function Maintenance({ user }) {
  const [records, setRecords] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { try { const { data } = await api.get("/maintenance"); setRecords(data); setError(""); } catch (e) { setError(errorMessage(e)); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  async function complete(id) { try { await api.patch(`/maintenance/${id}/complete`); await load(); } catch (e) { setError(errorMessage(e)); } }
  const canManage = ["Administrator", "AssetManager"].includes(user.role);
  return <div className="space-y-6"><div><p className="text-sm text-muted">Service records linked to registered institutional property.</p><h2 className="mt-1 text-[26px] font-bold tracking-tight text-ink">Maintenance</h2></div>{error && <ErrorBanner message={error} onRetry={load} />}<section className="panel overflow-hidden"><div className="border-b border-slate-100 px-5 py-5 md:px-6"><h3 className="font-bold text-ink">Service register <span className="ml-1 text-sm font-medium text-muted">({records.length})</span></h3></div>{loading ? <Loading /> : records.length ? <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Asset</th><th>Service issue</th><th>Reported</th><th>Cost</th><th>Status</th><th></th></tr></thead><tbody>{records.map((record) => <tr key={record.id}><td><b className="text-ink">{record.asset?.name}</b><span className="mt-0.5 block text-xs text-muted">{record.asset?.assetTag}</span></td><td className="max-w-[360px] whitespace-normal">{record.description}<span className="mt-1 block text-xs text-muted">Reported by {record.reportedBy}</span></td><td>{formatDate(record.reportedAtUtc)}</td><td>{formatCurrency(record.cost)}</td><td><StatusBadge value={record.status} /></td><td>{record.status === "Open" && canManage && <button className="button-secondary !px-3 !py-2" onClick={() => complete(record.id)}><Check size={14} />Complete</button>}</td></tr>)}</tbody></table></div> : <EmptyState title="No service records" body="Service reports raised from an asset's register entry appear here." />}</section></div>;
}

function Departments({ user }) {
  const [items, setItems] = useState([]);
  const [assets, setAssets] = useState([]);
  const [error, setError] = useState("");
  const [name, setName] = useState(""); const [code, setCode] = useState(""); const [location, setLocation] = useState("");
  const [busy, setBusy] = useState(false);
  const admin = user.role === "Administrator";
  const load = useCallback(async () => {
    try { const [departmentResponse, assetResponse] = await Promise.all([api.get("/departments"), api.get("/assets")]); setItems(departmentResponse.data); setAssets(assetResponse.data); setError(""); }
    catch (e) { setError(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  async function create(event) {
    event.preventDefault(); setBusy(true);
    try { await api.post("/departments", { name, code, location }); setName(""); setCode(""); setLocation(""); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  return <div className="space-y-6"><div><p className="text-sm text-muted">Organizational ownership and location for assigned assets.</p><h2 className="mt-1 text-[26px] font-bold tracking-tight text-ink">Departments</h2></div>{error && <ErrorBanner message={error} onRetry={load} />}<div className="grid gap-5 xl:grid-cols-[1fr_350px]"><section className="panel overflow-hidden"><div className="border-b border-slate-100 px-5 py-5"><h3 className="font-bold text-ink">Institution departments</h3></div>{items.length ? <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Department</th><th>Code</th><th>Location</th><th>Assets</th></tr></thead><tbody>{items.map((dept) => <tr key={dept.id}><td className="font-semibold text-ink">{dept.name}</td><td>{dept.code || "—"}</td><td>{dept.location || "—"}</td><td><span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700">{assets.filter((asset) => asset.departmentId === dept.id).length}</span></td></tr>)}</tbody></table></div> : <EmptyState title="No departments" body="Create a department to assign institutional assets." />}</section>
      {admin ? <form onSubmit={create} className="panel h-fit p-5"><div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-teal-50 p-2.5 text-teal-700"><Building2 size={19} /></span><div><h3 className="font-bold text-ink">Add department</h3><p className="text-xs text-muted">Create an ownership unit.</p></div></div><label className="field-label block">Department name<input required className="input mt-1.5" value={name} onChange={(e) => setName(e.target.value)} /></label><label className="field-label mt-4 block">Department code<input className="input mt-1.5" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Optional" /></label><label className="field-label mt-4 block">Location<input className="input mt-1.5" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Optional" /></label><button disabled={busy} className="button-primary mt-5 w-full"><Plus size={16} />{busy ? "Saving..." : "Create department"}</button></form> : <div className="panel h-fit p-5"><div className="flex items-start gap-3"><CircleHelp size={18} className="mt-0.5 text-teal-700" /><div><h3 className="font-bold text-ink">Department administration</h3><p className="mt-1 text-sm leading-6 text-muted">Only system administrators can add departments. Contact your administrator to request a change.</p></div></div></div>}</div></div>;
}

function UsersPage() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", password: "", role: "AssetManager", departmentId: "" });
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { const [u, d] = await Promise.all([api.get("/users"), api.get("/departments")]); setUsers(u.data); setDepartments(d.data); setError(""); } catch (e) { setError(errorMessage(e)); } }, []);
  useEffect(() => { load(); }, [load]);
  async function create(event) {
    event.preventDefault(); setBusy(true);
    try { await api.post("/users", { ...form, departmentId: form.departmentId ? Number(form.departmentId) : null }); setShowForm(false); setForm({ fullName: "", email: "", password: "", role: "AssetManager", departmentId: "" }); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  async function toggle(user) { try { await api.patch(`/users/${user.id}/active`, null, { params: { active: !user.isActive } }); await load(); } catch (e) { setError(errorMessage(e)); } }
  async function assignRole(user, role) {
    try { await api.patch(`/users/${user.id}/role`, null, { params: { role, departmentId: user.departmentId || undefined } }); await load(); }
    catch (e) { setError(errorMessage(e)); }
  }
  return <div className="space-y-6"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-sm text-muted">Access permissions are applied by user role.</p><h2 className="mt-1 text-[26px] font-bold tracking-tight text-ink">User accounts</h2></div><button className="button-primary" onClick={() => setShowForm(!showForm)}><Plus size={16} />Create account</button></div>{error && <ErrorBanner message={error} onRetry={load} />}
    {showForm && <form onSubmit={create} className="panel grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3"><label className="field-label">Full name<input required className="input mt-1.5" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label><label className="field-label">Email<input required type="email" className="input mt-1.5" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label className="field-label">Temporary password<input required minLength="12" type="password" className="input mt-1.5" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /><span className="mt-1 text-[11px] font-normal text-muted">At least 12 characters. Share securely.</span></label><label className="field-label">Role<select className="input mt-1.5" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{["Administrator", "AssetManager", "DepartmentHead", "Auditor"].map((role) => <option key={role}>{role}</option>)}</select></label><label className="field-label">Department<select className="input mt-1.5" value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}><option value="">Not assigned</option>{departments.map((dept) => <option key={dept.id} value={dept.id}>{dept.name}</option>)}</select></label><div className="flex items-end gap-2"><button disabled={busy} className="button-primary">{busy ? "Creating..." : "Create account"}</button><button type="button" className="button-secondary" onClick={() => setShowForm(false)}>Cancel</button></div></form>}
    <section className="panel overflow-hidden">{users.length ? <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>User</th><th>Role</th><th>Department</th><th>Status</th><th></th></tr></thead><tbody>{users.map((item) => <tr key={item.id}><td><b className="text-ink">{item.fullName}</b><span className="mt-0.5 block text-xs text-muted">{item.email}</span></td><td><select aria-label={`Role for ${item.fullName}`} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-ink" value={item.role} onChange={(e) => assignRole(item, e.target.value)}>{["Administrator", "AssetManager", "DepartmentHead", "Auditor"].map((role) => <option key={role}>{role}</option>)}</select></td><td>{item.departmentName || "—"}</td><td><StatusBadge value={item.isActive ? "Active" : "Inactive"} /></td><td className="text-right"><button className="button-secondary !px-3 !py-2" onClick={() => toggle(item)}>{item.isActive ? "Deactivate" : "Activate"}</button></td></tr>)}</tbody></table></div> : <Loading />}</section></div>;
}

function QRScanner({ onClose, onScan }) {
  const videoRef = useRef(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const reader = new BrowserMultiFormatReader();
    let active = true;
    reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
      if (result && active) {
        const value = result.getText();
        try { const tag = new URL(value).searchParams.get("tag"); onScan(tag || value); }
        catch { onScan(value); }
      }
    }).catch((e) => { if (active) setError(e.message || "Unable to access the camera."); });
    return () => { active = false; reader.reset(); };
  }, [onScan, videoRef]);
  return <Modal title="Scan asset QR code" onClose={onClose}><div className="space-y-3"><p className="text-sm text-muted">Point your camera at an Asset Ledger QR label.</p><video ref={(node) => { videoRef.current = node; }} className="aspect-video w-full rounded-xl bg-slate-950 object-cover" muted playsInline />{error && <p role="alert" className="text-sm text-rose-600">{error}</p>}</div></Modal>;
}

function StatCard({ title, value, icon: Icon, tone, caption }) {
  const tones = { teal: "bg-teal-50 text-teal-700", green: "bg-emerald-50 text-emerald-700", blue: "bg-sky-50 text-sky-700", amber: "bg-amber-50 text-amber-700" };
  return <div className="panel p-5"><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-muted">{title}</p><p className="mt-3 text-[30px] font-bold leading-none tracking-tight text-ink">{Number(value).toLocaleString()}</p></div><span className={`rounded-xl p-2.5 ${tones[tone]}`}><Icon size={19} /></span></div><p className="mt-4 text-xs text-muted">{caption}</p></div>;
}

function Modal({ title, onClose, children }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/35 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><div className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl md:p-6"><div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4"><h2 className="text-lg font-bold text-ink">{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>{children}</div></div>;
}

function ErrorBanner({ message, onRetry }) { return <div role="alert" className="flex items-center justify-between gap-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700"><span>{message}</span>{onRetry && <button className="shrink-0 font-semibold underline" onClick={onRetry}>Retry</button>}</div>; }
function Loading() { return <div className="grid min-h-40 place-items-center text-sm text-muted"><span className="flex items-center gap-2"><span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />Loading records...</span></div>; }
function EmptyState({ title, body }) { return <div className="grid min-h-44 place-items-center px-6 py-8 text-center"><div><span className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700"><Laptop size={19} /></span><h3 className="text-sm font-semibold text-ink">{title}</h3><p className="mt-1 text-xs text-muted">{body}</p></div></div>; }
function ConditionBadge({ value }) { const style = value === "New" || value === "Good" ? "bg-emerald-50 text-emerald-700" : value === "Fair" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"; return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${style}`}>{value}</span>; }
function StatusBadge({ value }) { const style = ["Available", "Active", "Completed"].includes(value) ? "bg-emerald-50 text-emerald-700" : ["Assigned", "Open"].includes(value) ? "bg-sky-50 text-sky-700" : value === "Inactive" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-700"; return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${style}`}>{value}</span>; }
function initials(name = "") { return name.split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase(); }
function dateInput(value) { return value ? new Date(value).toISOString().slice(0, 10) : ""; }
function formatDate(value) { return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "—"; }
function formatCurrency(value) { return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value || 0); }
function exportExcel(summary) {
  if (!summary) return;
  const rows = [["Institutional Asset Summary", ""], ["Generated", new Date().toLocaleString()], [], ["Metric", "Value"], ["Total assets", summary.totalAssets], ["Available", summary.availableAssets], ["Assigned", summary.assignedAssets], ["Under maintenance", summary.maintenanceAssets], ["Open maintenance records", summary.openMaintenance], ["Total recorded value", summary.totalValue], [], ["Assets by category", "Count"], ...summary.assetsByCategory.map((row) => [row.category, row.count])];
  const sheet = XLSX.utils.aoa_to_sheet(rows); sheet["!cols"] = [{ wch: 30 }, { wch: 22 }];
  const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, sheet, "Asset Summary");
  XLSX.writeFile(workbook, "institution-asset-summary.xlsx");
}
function downloadAssets(assets) {
  const sheet = XLSX.utils.json_to_sheet(assets.map((asset) => ({
    "Asset Tag": asset.assetTag, Name: asset.name, Category: asset.category, Manufacturer: asset.manufacturer,
    Model: asset.model, "Serial Number": asset.serialNumber, Condition: asset.condition, Status: asset.status,
    Department: asset.department?.name || "", Custodian: asset.assignedTo, "Purchase Price": asset.purchasePrice,
    "Purchase Date": asset.purchaseDate ? formatDate(asset.purchaseDate) : "", "Warranty Expiry": asset.warrantyExpiry ? formatDate(asset.warrantyExpiry) : "",
  })));
  const workbook = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(workbook, sheet, "Assets"); XLSX.writeFile(workbook, "institution-asset-register.xlsx");
}
function exportPDF(summary) {
  if (!summary) return;
  const pdf = new jsPDF(); pdf.setFontSize(18); pdf.text("Institutional Asset Summary", 16, 20);
  pdf.setFontSize(10); pdf.text(`Generated: ${new Date().toLocaleString()}`, 16, 29);
  const entries = [["Total assets", summary.totalAssets], ["Available", summary.availableAssets], ["Assigned", summary.assignedAssets], ["Under maintenance", summary.maintenanceAssets], ["Open maintenance records", summary.openMaintenance], ["Total recorded value", formatCurrency(summary.totalValue)]];
  let y = 44; entries.forEach(([label, value]) => { pdf.text(String(label), 16, y); pdf.text(String(value), 100, y); y += 9; });
  y += 7; pdf.setFontSize(13); pdf.text("Assets by category", 16, y); y += 9; pdf.setFontSize(10);
  summary.assetsByCategory.forEach((row) => { pdf.text(String(row.category), 16, y); pdf.text(String(row.count), 100, y); y += 8; });
  pdf.save("institution-asset-summary.pdf");
}
function printQRCode(asset) {
  const svg = document.getElementById("asset-qr");
  if (!svg) return;
  const xml = new XMLSerializer().serializeToString(svg);
  const popup = window.open("", "_blank", "width=420,height=520");
  if (!popup) return;
  popup.document.write(`<html><head><title>Asset QR label</title><style>body{font-family:Arial,sans-serif;text-align:center;padding:32px;color:#142c32}svg{width:220px;height:220px}.tag{font-size:13px;color:#6d7f83}</style></head><body>${xml}<h2>${escapeHtml(asset.name)}</h2><p class="tag">${escapeHtml(asset.assetTag)}</p><script>window.onload=()=>{window.print();window.close()}</script></body></html>`);
  popup.document.close();
}
function escapeHtml(value = "") { return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); }

export default App;
