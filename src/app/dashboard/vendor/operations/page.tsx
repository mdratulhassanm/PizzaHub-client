"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Bell, Clock, ClipboardList, Pizza, RefreshCw, Settings, TrendingUp } from "lucide-react";
import OrderLineItems, { type MultiPizzaOrder } from "@/components/orders/OrderLineItems";
import OrderProgress, { type OrderStage } from "@/components/orders/OrderProgress";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
interface VendorSettings {
  acceptingOrders: boolean; openTime: string; closeTime: string; prepMinutes: number;
  unavailableExtras: string[]; notice: string;
}
interface Extra { id: string; label: string; price: number; }
interface VendorOrder extends MultiPizzaOrder {
  _id: string; status: OrderStage; createdAt: string; deliveryDate: string;
  deliveryAddress: string; estimatedMinutes?: number;
  customer?: { name?: string; email?: string };
  statusHistory?: { status: OrderStage; at: string }[];
}
interface Analytics {
  summary: { total: number; delivered: number; pending: number; revenue: number; pizzas: number };
  bestSellers: { name: string; sold: number }[];
}
const steps: Record<string, OrderStage> = {
  pending: "accepted", accepted: "preparing", preparing: "baking", baking: "out_for_delivery", out_for_delivery: "delivered",
};
const labels: Record<string, string> = {
  accepted: "Accept", preparing: "Start Preparing", baking: "Start Baking", out_for_delivery: "Out for Delivery", delivered: "Mark Delivered",
};
async function getVendorToken() {
  const session = await fetch(`${API}/api/auth/get-session`, { credentials: "include", cache: "no-store" });
  const user = await session.json().catch(() => null);
  if (!session.ok || user?.user?.role !== "vendor" || user?.user?.isBlocked) throw new Error("Sign in with an active vendor account.");
  const response = await fetch(`${API}/api/auth/token`, { credentials: "include", cache: "no-store" });
  const token = await response.json().catch(() => null);
  if (!response.ok || !token?.token) throw new Error("Authentication expired.");
  return String(token.token);
}
async function authed(path: string, token: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options, credentials: "include", cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.message || "Server request failed.");
  return result.data;
}
export default function VendorOperationsPage() {
  const [token, setToken] = useState("");
  const [settings, setSettings] = useState<VendorSettings | null>(null);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [orders, setOrders] = useState<VendorOrder[]>([]);
  const [stats, setStats] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [workingOrder, setWorkingOrder] = useState("");
  const [error, setError] = useState("");
  const known = useRef<Set<string> | null>(null);
  const poll = useCallback(async (jwt: string, announce = false) => {
    try {
      const [latestOrders, analytics] = await Promise.all([
        authed("/api/orders/vendor/my-orders", jwt), authed("/api/operations/vendor/analytics", jwt),
      ]);
      const list = latestOrders as VendorOrder[];
      const ids = new Set(list.filter((o) => o.status === "pending").map((o) => o._id));
      if (announce && known.current) {
        const newlyArrived = [...ids].filter((id) => !known.current?.has(id));
        if (newlyArrived.length) toast.info(`${newlyArrived.length} new customer order(s)`, { duration: 6000 });
      }
      known.current = ids;
      setOrders(list); setStats(analytics as Analytics); setError("");
    } catch (e) { if (!announce) setError(e instanceof Error ? e.message : "Could not load orders."); }
  }, []);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const jwt = await getVendorToken();
        const [s, x] = await Promise.all([authed("/api/operations/vendor", jwt), fetch(`${API}/api/commerce/extras`).then((r) => r.json())]);
        if (cancelled) return;
        setToken(jwt); setSettings(s as VendorSettings); setExtras(x.data ?? []);
        await poll(jwt);
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load."); }
      finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [poll]);
  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void poll(token, true); }, 12000);
    return () => window.clearInterval(timer);
  }, [token, poll]);
  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!settings) return; setWorking(true);
    try {
      await authed("/api/operations/vendor", token, { method: "PATCH", body: JSON.stringify(settings) });
      toast.success("Restaurant settings saved.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Save failed."); }
    finally { setWorking(false); }
  }
  async function changeStatus(order: VendorOrder, status: OrderStage) {
    if (!window.confirm(`Change order #${order._id.slice(-8).toUpperCase()} to ${status.replaceAll("_", " ")}?`)) return;
    setWorkingOrder(order._id);
    try {
      await authed(`/api/orders/vendor/${encodeURIComponent(order._id)}/status`, token, { method: "PATCH", body: JSON.stringify({ status }) });
      toast.success(`Order marked ${status.replaceAll("_", " ")}.`);
      await poll(token);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not update order."); }
    finally { setWorkingOrder(""); }
  }
  if (loading) return <main className="min-h-screen bg-[#080808] p-10 text-white">Loading restaurant operations…</main>;
  return <main className="min-h-screen bg-[#080808] px-4 py-10 text-white">
    <div className="mx-auto max-w-6xl space-y-8">
      <Link href="/dashboard/vendor" className="text-red-300 underline">Back to vendor dashboard</Link>
      <header><h1 className="flex items-center gap-3 text-3xl font-extrabold"><Settings className="text-red-400"/> Restaurant Operations</h1>
        <p className="mt-2 text-gray-400">Manage availability, live orders, preparation time and business analytics.</p></header>
      {error && <p role="alert" className="rounded-xl border border-red-800 bg-red-950/30 p-4 text-red-300">{error}</p>}
      {stats && <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[
        { name: "Total orders", value: stats.summary.total },
        { name: "Pending", value: stats.summary.pending },
        { name: "Delivered", value: stats.summary.delivered },
        { name: "Pizzas sold", value: stats.summary.pizzas },
        { name: "Delivered sales", value: `৳${stats.summary.revenue.toLocaleString("en-BD")}` },
      ].map((x) => <div key={x.name} className="rounded-xl border border-[#351010] bg-[#141414] p-4"><p className="text-xs text-gray-400">{x.name}</p><strong className="mt-2 block text-2xl text-red-300">{x.value}</strong></div>)}</section>}
      <div className="grid gap-6 lg:grid-cols-2">
        {settings && <form onSubmit={saveSettings} className="space-y-4 rounded-2xl border border-[#351010] bg-[#141414] p-6">
          <h2 className="flex items-center gap-2 text-xl font-bold"><Clock size={20}/> Restaurant Settings</h2>
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={settings.acceptingOrders} onChange={(e) => setSettings({ ...settings, acceptingOrders: e.target.checked })} className="accent-green-600"/> Accepting orders</label>
          <div className="grid grid-cols-2 gap-4">{(["openTime", "closeTime"] as const).map((field) => <label key={field} className="text-sm">{field === "openTime" ? "Open time" : "Close time"} (Dhaka)
            <input type="time" value={settings[field]} onChange={(e) => setSettings({ ...settings, [field]: e.target.value })} className="mt-2 w-full rounded-lg border border-[#482020] bg-black p-3"/>
          </label>)}</div>
          <label className="block text-sm">Estimated kitchen prep time (minutes)
            <input type="number" min={10} max={180} value={settings.prepMinutes} onChange={(e) => setSettings({ ...settings, prepMinutes: Number(e.target.value) })} className="mt-2 w-full rounded-lg border border-[#482020] bg-black p-3"/>
          </label>
          <label className="block text-sm">Notice shown to customers
            <input maxLength={160} value={settings.notice} onChange={(e) => setSettings({ ...settings, notice: e.target.value })} className="mt-2 w-full rounded-lg border border-[#482020] bg-black p-3"/>
          </label>
          <div><p className="mb-3 text-sm font-semibold">Unavailable toppings</p>
            <div className="grid grid-cols-2 gap-2">{extras.map((extra) => <label key={extra.id} className="flex items-center gap-2 text-xs text-gray-300">
              <input type="checkbox" checked={settings.unavailableExtras.includes(extra.id)} onChange={(e) => setSettings({ ...settings, unavailableExtras: e.target.checked ? [...settings.unavailableExtras, extra.id] : settings.unavailableExtras.filter((id) => id !== extra.id) })} className="accent-red-600"/>
              {extra.label} sold out
            </label>)}</div>
          </div>
          <button disabled={working} className="w-full rounded-lg bg-[#C9151B] p-3 font-semibold disabled:opacity-50">{working ? "Saving…" : "Save restaurant settings"}</button>
        </form>}
        <section className="rounded-2xl border border-[#351010] bg-[#141414] p-6">
          <h2 className="flex items-center gap-2 text-xl font-bold"><TrendingUp size={20}/> Best-selling pizzas</h2>
          {!stats?.bestSellers.length ? <p className="mt-5 text-sm text-gray-400">No delivered pizza orders yet.</p> : <ol className="mt-5 space-y-3">{stats.bestSellers.map((item, i) => <li key={item.name} className="flex justify-between border-b border-[#351010] pb-3"><span>{i+1}. {item.name}</span><strong>{item.sold} sold</strong></li>)}</ol>}
          <div className="mt-6 flex gap-3 rounded-lg border border-[#351010] p-4 text-xs text-gray-400"><Pizza size={24} className="shrink-0 text-red-400"/> Revenue counts delivered order totals only. Analytics do not imply a processed online payment.</div>
        </section>
      </div>
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4"><h2 className="flex items-center gap-2 text-2xl font-bold"><ClipboardList/> Incoming &amp; Active Orders</h2>
          <button type="button" onClick={() => void poll(token)} className="inline-flex gap-2 rounded-lg border border-[#351010] p-3"><RefreshCw size={18}/> Refresh</button></div>
        <p className="flex items-center gap-2 text-xs text-gray-400"><Bell size={14}/> Checks for new orders every 12 seconds while this page is visible. No push notifications outside the browser.</p>
        {!orders.length && <p className="rounded-xl bg-[#141414] p-6 text-gray-400">No orders received.</p>}
        {orders.map((order) => <article key={order._id} className="rounded-xl border border-[#351010] bg-[#141414] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-gray-400">#{order._id.slice(-8).toUpperCase()} · {order.customer?.name || "Customer"}</p>
            <h3 className="mt-2 font-bold capitalize">{order.status.replaceAll("_", " ")}</h3><p className="text-sm text-gray-400">Delivery: {order.deliveryDate ? new Date(order.deliveryDate).toLocaleDateString("en-GB") : "not set"} · {order.deliveryAddress}</p></div>
            <div className="flex flex-wrap gap-2">{steps[order.status] && <button disabled={workingOrder === order._id} onClick={() => void changeStatus(order, steps[order.status])} className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold disabled:opacity-50">{labels[steps[order.status]]}</button>}
              {order.status === "pending" && <button disabled={workingOrder === order._id} onClick={() => void changeStatus(order, "rejected")} className="rounded-lg bg-red-800 px-4 py-2 text-sm">Reject</button>}
            </div>
          </div>
          <OrderLineItems order={order}/>
          <details className="mt-4"><summary className="cursor-pointer text-sm text-red-300">View order progress</summary><div className="mt-3"><OrderProgress order={order}/></div></details>
        </article>)}
      </section>
    </div>
  </main>;
}
