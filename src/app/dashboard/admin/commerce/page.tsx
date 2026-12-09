"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BadgeCheck, Flag, Tag, ShieldCheck } from "lucide-react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
interface Coupon { code: string; kind: "percent" | "fixed" | "bogo" | "delivery"; value: number; minSubtotal: number; maxDiscount: number; firstOrderOnly: boolean; active: boolean; }
interface Report { _id: string; reviewId: string; reason: string; updatedAt: string; review: { _id: string; comment: string; customerName: string; hidden?: boolean; rating: number } | null; }
const defaultCoupon: Coupon = { code: "", kind: "percent", value: 10, minSubtotal: 500, maxDiscount: 150, firstOrderOnly: false, active: true };
const inputClass = "mt-1 w-full rounded-lg border border-[#482020] bg-black p-3";
async function sessionToken() {
  const session = await fetch(`${API}/api/auth/get-session`, { credentials: "include", cache: "no-store" });
  const user = await session.json().catch(() => null);
  if (!session.ok || user?.user?.role !== "admin" || user?.user?.isBlocked) throw new Error("Administrator login required.");
  const response = await fetch(`${API}/api/auth/token`, { credentials: "include", cache: "no-store" });
  const value = await response.json().catch(() => null);
  if (!response.ok || !value?.token) throw new Error("Authentication expired.");
  return String(value.token);
}
async function authorized(token: string, path: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, { ...options, credentials: "include", cache: "no-store", headers: { Authorization: `Bearer ${token}`, ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers } });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.message || "Request failed.");
  return result.data;
}
export default function AdminCommercePage() {
  const [token, setToken] = useState("");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [editing, setEditing] = useState<Coupon>(defaultCoupon);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reload = useCallback(async (jwt: string) => {
    const [codes, flagged] = await Promise.all([
      authorized(jwt, "/api/commerce/admin/coupons"), authorized(jwt, "/api/commerce/admin/reports"),
    ]);
    setCoupons(codes as Coupon[]); setReports(flagged as Report[]);
  }, []);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const jwt = await sessionToken(); if (cancelled) return;
        setToken(jwt); await reload(jwt);
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Cannot load admin tools."); }
      finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [reload]);
  async function saveCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      await authorized(token, "/api/commerce/admin/coupons", { method: "PUT", body: JSON.stringify(editing) });
      await reload(token); toast.success(`Coupon ${editing.code} saved.`); setEditing(defaultCoupon);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save coupon."); }
    finally { setBusy(false); }
  }
  async function moderate(reviewId: string, hidden: boolean) {
    setBusy(true);
    try {
      await authorized(token, `/api/commerce/admin/reviews/${encodeURIComponent(reviewId)}`, { method: "PATCH", body: JSON.stringify({ hidden }) });
      toast.success(hidden ? "Review hidden." : "Review restored."); await reload(token);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not moderate review."); }
    finally { setBusy(false); }
  }
  if (loading) return <main className="min-h-screen bg-[#080808] p-10 text-white">Loading commerce administration…</main>;
  return <main className="min-h-screen bg-[#080808] px-4 py-10 text-white"><div className="mx-auto max-w-5xl space-y-8">
    <Link href="/dashboard/admin" className="text-red-300 underline">Back to admin dashboard</Link>
    <header><h1 className="flex items-center gap-3 text-3xl font-extrabold"><ShieldCheck className="text-red-400"/> Coupons &amp; Reviews</h1><p className="mt-2 text-gray-400">Control offers and moderate customer-reported reviews.</p></header>
    {error && <p role="alert" className="rounded-xl border border-red-800 p-4 text-red-300">{error}</p>}
    <section className="rounded-2xl border border-[#351010] bg-[#141414] p-6">
      <h2 className="flex items-center gap-2 text-xl font-bold"><Tag/> Promotion codes</h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">{coupons.map((code) => <button type="button" onClick={() => setEditing({ ...code })} key={code.code} className="rounded-lg border border-[#482020] p-4 text-left hover:border-red-400"><strong>{code.code}</strong><p className="mt-1 text-xs text-gray-400">{code.kind} · min ৳{code.minSubtotal} · {code.active ? "Active" : "Disabled"}</p></button>)}</div>
      <form onSubmit={saveCoupon} className="mt-6 space-y-4 border-t border-[#351010] pt-5">
        <h3 className="font-bold">Create / edit offer</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Code<input required pattern="[A-Z0-9]{3,18}" maxLength={18} value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })} className={inputClass}/></label>
          <label className="text-sm">Discount type<select value={editing.kind} onChange={(e) => setEditing({ ...editing, kind: e.target.value as Coupon["kind"] })} className={inputClass}><option value="percent">Percent</option><option value="fixed">Flat discount</option><option value="bogo">Buy 1 get 1</option><option value="delivery">Free delivery</option></select></label>
          {(["value", "minSubtotal", "maxDiscount"] as const).map((field) => <label key={field} className="text-sm">{field === "value" ? "Percent / flat amount" : field === "minSubtotal" ? "Minimum food subtotal" : "Maximum discount"}
            <input type="number" min={0} max={field === "minSubtotal" ? 50000 : field === "maxDiscount" ? 5000 : 1000} required value={editing[field]} onChange={(e) => setEditing({ ...editing, [field]: Number(e.target.value) })} className={inputClass}/></label>)}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.firstOrderOnly} onChange={(e) => setEditing({ ...editing, firstOrderOnly: e.target.checked })}/> First order only</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })}/> Coupon active</label>
        <div className="flex gap-3"><button disabled={busy} className="rounded-lg bg-[#C9151B] px-5 py-3 font-semibold disabled:opacity-50">Save promotion</button>
          <button type="button" onClick={() => setEditing(defaultCoupon)} className="rounded-lg border border-[#482020] px-5 py-3">New code</button></div>
      </form>
    </section>
    <section className="rounded-2xl border border-[#351010] bg-[#141414] p-6">
      <h2 className="flex items-center gap-2 text-xl font-bold"><Flag/> Reported customer reviews</h2>
      {!reports.length ? <p className="mt-5 text-gray-400">No reports.</p> : <div className="mt-5 space-y-4">{reports.map((r) => <article key={r._id} className="rounded-xl border border-[#351010] p-4">
        <p className="text-xs text-amber-300">Reason: {r.reason} · {new Date(r.updatedAt).toLocaleString("en-BD")}</p>
        {r.review ? <><p className="mt-2 text-sm font-semibold">{r.review.customerName} · {r.review.rating}/5 <span className="text-gray-400">{r.review.hidden ? "(Hidden)" : "(Visible)"}</span></p>
          <p className="mt-2 text-sm text-gray-300">{r.review.comment}</p>
          <button disabled={busy} onClick={() => void moderate(String(r.review!._id), !r.review!.hidden)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-red-700 px-4 py-2 text-sm font-semibold disabled:opacity-50"><BadgeCheck size={16}/>{r.review.hidden ? "Restore review" : "Hide review"}</button></> : <p className="mt-2 text-gray-500">Review was deleted.</p>}
      </article>)}</div>}
    </section>
  </div></main>;
}
