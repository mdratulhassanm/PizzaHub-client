"use client";
import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Gift, ShoppingCart, Trash2, Plus, Minus, LoaderCircle, TicketPercent } from "lucide-react";
import {
  CART_KEY, parseCart, saveCart, removeCartLine, updateCartQuantity,
  cartEvent, money, linePrice, cartTotal, type PizzaCartLine,
} from "@/lib/pizza-cart";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
const subscribe = (callback: () => void) => {
  window.addEventListener(cartEvent, callback); window.addEventListener("storage", callback);
  return () => { window.removeEventListener(cartEvent, callback); window.removeEventListener("storage", callback); };
};
const snapshot = () => localStorage.getItem(CART_KEY) ?? "[]";
const serverSnapshot = () => "[]";
function tomorrowDhaka() {
  const now = new Date();
  const local = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Dhaka" }));
  local.setDate(local.getDate() + 1);
  return `${local.getFullYear()}-${String(local.getMonth()+1).padStart(2,"0")}-${String(local.getDate()).padStart(2,"0")}`;
}
interface Quote { subtotal: number; discount: number; deliveryFee: number; redeemPoints: number; total: number; couponCode: string; }
interface Offer { code: string; kind: string; minSubtotal: number; active: boolean; }
const darkInput = "mt-2 w-full rounded-lg border border-[#482020] bg-black p-3 text-white";
async function signedInToken(): Promise<string> {
  const session = await fetch(`${API}/api/auth/get-session`, { credentials: "include", cache: "no-store" });
  const payload = await session.json().catch(() => null);
  if (!session.ok || !payload?.user || payload.user.role !== "customer" || payload.user.isBlocked) {
    throw new Error("Please sign in with an active customer account.");
  }
  const tokenResponse = await fetch(`${API}/api/auth/token`, { credentials: "include", cache: "no-store" });
  const token = await tokenResponse.json().catch(() => null);
  if (!tokenResponse.ok || !token?.token) throw new Error("Authentication expired. Please sign in again.");
  return token.token as string;
}
export default function CartPage() {
  const router = useRouter();
  const stored = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const cart = useMemo<PizzaCartLine[]>(() => parseCart(stored), [stored]);
  const subtotal = cartTotal(cart);
  const [date, setDate] = useState(() => tomorrowDhaka());
  const [address, setAddress] = useState("");
  const [rememberAddress, setRememberAddress] = useState(false);
  const [message, setMessage] = useState("");
  const [coupon, setCoupon] = useState("");
  const [redeem, setRedeem] = useState(0);
  const [points, setPoints] = useState<number | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quotedFingerprint, setQuotedFingerprint] = useState("");
  const [busy, setBusy] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const fingerprint = JSON.stringify({ stored, date, address, message, coupon, redeem });
  const quoteReady = quote && quotedFingerprint === fingerprint;
  useEffect(() => {
    void fetch(`${API}/api/commerce/offers`, { cache: "no-store" }).then((x) => x.json()).then((x) => setOffers(x.data ?? [])).catch(() => {});
  }, []);
  const requestLines = cart.map((x) => ({ itemId: x.itemId, halfItemId: x.halfItemId, size: x.size ?? "medium", crust: x.crust ?? "classic", quantity: x.quantity, extras: x.extras.map((e) => e.id) }));
  const requestData = () => ({ lines: requestLines, deliveryDate: date, deliveryAddress: address.trim(), message: message.trim(), couponCode: coupon.trim().toUpperCase() || undefined, redeemPoints: redeem });
  function updateQuantity(key: string, value: number) {
    try { updateCartQuantity(key, value); } catch (error) { toast.error(error instanceof Error ? error.message : "Invalid quantity."); }
  }
  async function preview() {
    setQuoting(true);
    try {
      const token = await signedInToken();
      const res = await fetch(`${API}/api/commerce/quote`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(requestData()),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok || !result?.success) throw new Error(result?.message || "Could not calculate total.");
      setQuote(result.data as Quote); setQuotedFingerprint(fingerprint);
      setPoints(result.walletBalance ?? 0);
      toast.success("Price verified by PizzaHub server.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not calculate total."); }
    finally { setQuoting(false); }
  }
  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cart.length || busy) return;
    setBusy(true);
    try {
      const token = await signedInToken();
      // Preserve the same idempotency key if a network retry happens with the same cart and address.
      const key = "pizzahub-checkout-retry";
      const content = JSON.stringify(requestData());
      const old = JSON.parse(sessionStorage.getItem(key) || "null") as { content: string; id: string } | null;
      const id = old?.content === content ? old.id : crypto.randomUUID();
      sessionStorage.setItem(key, JSON.stringify({ content, id }));
      const response = await fetch(`${API}/api/commerce/checkout`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...requestData(), clientOrderId: id }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success) throw new Error(payload?.message ?? "Checkout failed.");
      if (rememberAddress) localStorage.setItem("pizzahub-saved-address", address.trim());
      sessionStorage.removeItem(key); saveCart([]);
      toast.success("Order placed! Pay nothing online; follow your order in tracking.");
      router.push(`/track-order?orderId=${encodeURIComponent(payload.data._id)}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Checkout failed.");
    } finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-[#080808] px-4 py-10 text-white">
    <div className="mx-auto max-w-6xl">
      <Link href="/menu" className="inline-flex items-center gap-2 text-red-300"><ArrowLeft size={18}/> Browse menu</Link>
      <h1 className="mt-5 flex items-center gap-3 text-3xl font-extrabold"><ShoppingCart className="text-[#E51B23]"/> Your Pizza Cart</h1>
      {!cart.length ? <section className="mt-10 rounded-2xl border border-[#351010] bg-[#141414] p-10 text-center"><p className="mb-5">Your cart is empty.</p><Link href="/menu" className="rounded-xl bg-[#C9151B] px-6 py-3 font-bold">Choose pizzas</Link></section> :
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <section aria-label="Selected pizzas" className="space-y-4">
          {cart.map((line) => <article key={line.key} className="flex gap-4 rounded-2xl border border-[#351010] bg-[#141414] p-4">
            {line.image ? <img src={line.image} alt="" className="h-24 w-24 shrink-0 rounded-lg object-cover"/> : <div className="h-24 w-24 shrink-0 rounded-lg bg-[#351010]"/>}
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">{line.itemName}{line.halfName ? ` + half ${line.halfName}` : ""}</h2>
              <p className="mt-1 text-sm text-gray-400">{line.size ?? "medium"} · {line.crust ?? "classic"} crust</p>
              <p className="text-xs text-gray-400">{line.extras.length ? line.extras.map((e) => e.label).join(", ") : "No extra toppings"}</p>
              <p className="mt-2 font-bold text-red-400">{money(linePrice(line))} each · {money(linePrice(line) * line.quantity)}</p>
              <div className="mt-3 flex items-center gap-3">
                <button type="button" aria-label="Decrease" onClick={() => updateQuantity(line.key, line.quantity - 1)} className="rounded-lg border border-[#555] p-2"><Minus size={16}/></button>
                <strong>{line.quantity}</strong>
                <button type="button" aria-label="Increase" onClick={() => updateQuantity(line.key, line.quantity + 1)} className="rounded-lg border border-[#555] p-2"><Plus size={16}/></button>
                <button type="button" aria-label={`Remove ${line.itemName}`} onClick={() => removeCartLine(line.key)} className="ml-auto rounded-lg p-2 text-red-400"><Trash2 size={18}/></button>
              </div>
            </div>
          </article>)}
          <div className="rounded-xl border border-[#351010] bg-[#141414] p-4 text-sm text-gray-400">
            <p>All pizzas must be from one restaurant. Prices, menu availability and toppings are rechecked on the server at checkout.</p>
            <p className="mt-2">Restaurant may show updated prices since you last added an item.</p>
          </div>
        </section>
        <form onSubmit={checkout} className="h-fit space-y-5 rounded-2xl border border-[#351010] bg-[#141414] p-6">
          <h2 className="text-2xl font-bold">Checkout</h2>
          <label className="block text-sm font-semibold">Delivery date
            <input required type="date" min={tomorrowDhaka()} value={date} onChange={(e) => setDate(e.target.value)} className={darkInput}/>
          </label>
          <label className="block text-sm font-semibold">Delivery address
            <textarea required minLength={5} maxLength={300} rows={3} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House, road, area, city" className={darkInput}/>
          </label>
          <button type="button" onClick={() => { try { const saved = localStorage.getItem("pizzahub-saved-address"); if (!saved) toast.info("No address saved on this device."); else setAddress(saved); } catch { toast.error("Browser storage unavailable."); } }} className="text-left text-xs text-red-300 underline">Use a previously saved address</button>
          <label className="flex items-center gap-2 text-xs text-gray-400"><input type="checkbox" checked={rememberAddress} onChange={(e) => setRememberAddress(e.target.checked)} className="accent-red-600"/> Remember this address on this device</label>
          <label className="block text-sm font-semibold">Special instructions (optional)
            <textarea value={message} maxLength={500} rows={2} onChange={(e) => setMessage(e.target.value)} placeholder="No onions, contactless delivery..." className={darkInput}/>
          </label>
          <label className="block text-sm font-semibold"><span className="inline-flex items-center gap-2"><TicketPercent size={16}/> Coupon code</span>
            <input maxLength={18} value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="WELCOME10 / FAMILY15 / BOGO" className={darkInput}/>
          </label>
          {offers.length > 0 && <p className="text-xs text-gray-400">Offers: {offers.map((x) => x.code).join(" · ")}. Conditions apply.</p>}
          <label className="block text-sm font-semibold"><span className="inline-flex items-center gap-2"><Gift size={16}/> Redeem loyalty points</span>
            <input type="number" min={0} max={1000} step={1} value={redeem} onChange={(e) => setRedeem(Math.max(0, Math.min(1000, Math.floor(Number(e.target.value) || 0))))} className={darkInput}/>
            <span className="mt-1 block text-xs font-normal text-gray-400">1 point = ৳1, up to 25% of food subtotal after coupons. {points !== null ? `Balance: ${points} points.` : "Sign in and verify total to see your balance."}</span>
          </label>
          <button type="button" disabled={quoting || busy} onClick={() => void preview()} className="w-full rounded-lg border border-red-800 p-3 font-semibold text-red-300 disabled:opacity-50">
            {quoting ? "Calculating..." : "Verify coupon & final total"}
          </button>
          <div aria-live="polite" className="space-y-2 border-t border-[#351010] pt-4 text-sm">
            <p className="flex justify-between"><span>Estimated food subtotal</span><strong>{money(subtotal)}</strong></p>
            {quoteReady ? <>
              <p className="flex justify-between"><span>Coupon discount</span><strong>-{money(quote.discount)}</strong></p>
              <p className="flex justify-between"><span>Delivery fee</span><strong>{money(quote.deliveryFee)}</strong></p>
              <p className="flex justify-between"><span>Points redeemed</span><strong>-{money(quote.redeemPoints)}</strong></p>
              <p className="flex justify-between border-t border-[#351010] pt-3 text-xl"><strong>Final total</strong><strong className="text-red-400">{money(quote.total)}</strong></p>
            </> : <p className="text-xs text-amber-300">Final total (including delivery, offers and loyalty) is calculated by the server. Verify it before ordering.</p>}
          </div>
          <p className="text-xs text-gray-400">This creates an order request; no online payment is processed.</p>
          <button type="submit" disabled={busy || quoting || !quoteReady} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C9151B] px-4 py-4 font-bold disabled:opacity-50">
            {busy ? <><LoaderCircle className="animate-spin" size={20}/> Placing...</> : "Place Order"}
          </button>
        </form>
      </div>}
    </div>
  </main>;
}
