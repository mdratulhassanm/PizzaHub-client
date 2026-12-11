"use client";
import { getCatalogImage } from "@/lib/catalog-images";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft, ShoppingCart, Plus, Minus, Star, LoaderCircle,
  MapPin, Store, ShieldCheck, Pizza, CheckCircle,
} from "lucide-react";
import { addToCart, money, type PizzaExtra, type PizzaSize, type PizzaCrust, SIZE_OPTIONS, CRUST_OPTIONS } from "@/lib/pizza-cart";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");

interface MenuItem {
  _id: string;
  itemName: string;
  category: string;
  description?: string;
  price: number;
  location?: string;
  images: string[];
  vendorId: string;
  status: string;
  isActive?: boolean;
  vendor?: { name?: string; businessName?: string };
  businessName?: string;
  vendorName?: string;
}
interface Review {
  _id: string;
  customerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  updatedAt: string;
}
interface ReviewSummary { count: number; average: number; }

function RatingStars({ value }: { value: number }) {
  return <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, index) => (
      <Star key={index} size={16} className={index < Math.round(value) ? "fill-amber-400 text-amber-400" : "text-gray-600"} />
    ))}
  </span>;
}

export default function PizzaDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<MenuItem | null>(null);
  const [extras, setExtras] = useState<PizzaExtra[]>([]);
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [size, setSize] = useState<PizzaSize>("medium");
  const [crust, setCrust] = useState<PizzaCrust>("classic");
  const [halfItemId, setHalfItemId] = useState("");
  const [halfOptions, setHalfOptions] = useState<{itemId:string; itemName:string; price:number}[]>([]);
  const [restaurant, setRestaurant] = useState<{acceptingOrders:boolean; unavailableExtras:string[]; openTime:string; closeTime:string; notice:string} | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [extrasReady, setExtrasReady] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>({ count: 0, average: 0 });
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewSaving, setReviewSaving] = useState(false);

  const reloadReviews = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(`${API}/api/commerce/reviews/${encodeURIComponent(id)}`, { cache: "no-store", signal });
    if (!response.ok) throw new Error("Reviews are temporarily unavailable.");
    const data = await response.json();
    if (!signal?.aborted) {
      setReviews(data.data ?? []);
      setSummary(data.summary ?? { count: 0, average: 0 });
    }
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        setLoading(true);
        setError("");
        setExtrasReady(false);
        const [menuResponse, extraResponse] = await Promise.all([
          fetch(`${API}/api/menu/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal }),
          fetch(`${API}/api/commerce/extras`, { cache: "no-store", signal: controller.signal }),
        ]);
        if (!menuResponse.ok) throw new Error("Pizza not found.");
        const menuData = await menuResponse.json();
        const pizza = menuData.data ?? menuData;
        if (pizza?.status !== "approved" || pizza.isActive === false) throw new Error("This pizza is unavailable.");
        if (!controller.signal.aborted) {
          setItem(pizza);
          setSelectedExtras([]);
          setQuantity(1);
          setSize("medium"); setCrust("classic"); setHalfItemId("");
          setSelectedImage(0);
          setImageFailed(false);
        }
        if (extraResponse.ok) {
          const extraData = await extraResponse.json();
          if (!controller.signal.aborted) {
            setExtras(extraData.data ?? []);
            setExtrasReady(true);
          }
        } else if (!controller.signal.aborted) {
          setExtrasReady(false);
        }
        const vendor = String(pizza?.vendorId ?? "");
        if (vendor) {
          const [settingsResult, halvesResult] = await Promise.all([
            fetch(`${API}/api/operations/restaurants/${encodeURIComponent(vendor)}`, { cache: "no-store", signal: controller.signal }).catch(() => null),
            fetch(`${API}/api/commerce/pizzas/${encodeURIComponent(id)}/halves`, { cache: "no-store", signal: controller.signal }).catch(() => null),
          ]);
          if (settingsResult?.ok) {
            const result = await settingsResult.json();
            if (!controller.signal.aborted) setRestaurant(result.data ?? null);
          }
          if (halvesResult?.ok) {
            const result = await halvesResult.json();
            if (!controller.signal.aborted) setHalfOptions(result.data ?? []);
          }
        }
        await reloadReviews(controller.signal).catch(() => {});
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load pizza.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [id, reloadReviews]);

  const isPizza = ["Classic Pizzas", "Vegetarian Pizzas", "Meat Lovers", "Specialty / Gourmet Pizzas"].includes(item?.category ?? "");
  const chosenExtras = useMemo(() => isPizza ? extras.filter((extra) => selectedExtras.includes(extra.id)) : [], [extras, selectedExtras, isPizza]);
  const half = halfOptions.find((x) => x.itemId === halfItemId);
  const avgBase = ((item?.price ?? 0) + (half?.price ?? (item?.price ?? 0))) / 2;
  const unitPrice = Math.round(avgBase * (isPizza ? (SIZE_OPTIONS.find((x) => x.id === size)?.multiplier ?? 1) : 1)) +
    (isPizza ? (CRUST_OPTIONS.find((x) => x.id === crust)?.price ?? 0) : 0) +
    chosenExtras.reduce((sum, extra) => sum + extra.price, 0);
  const images = item ? Array.from(new Set([getCatalogImage(item), ...(item.images ?? [])].filter((image): image is string => Boolean(image)))) : [];
  const vendorName = item?.vendor?.businessName || item?.vendor?.name || item?.businessName || item?.vendorName || "PizzaHub Restaurant";

  function addPizza() {
    if (!item || !extrasReady) return;
    if (restaurant?.acceptingOrders === false) { toast.error("This restaurant is not accepting orders."); return; }
    try {
      addToCart({
        itemId: item._id, itemName: item.itemName, vendorId: item.vendorId,
        image: images[0] ?? "", basePrice: item.price,
        halfItemId: half?.itemId, halfName: half?.itemName, halfBasePrice: half?.price,
        size: isPizza ? size : "medium", crust: isPizza ? crust : "classic",
        extras: chosenExtras, quantity,
      });
      toast.success(`${quantity} × ${item.itemName} added to cart.`);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not add pizza."); }
  }

  async function reportReview(reviewId: string) {
    const raw = window.prompt("Report reason: spam, abusive, misleading, other", "spam");
    if (!raw) return;
    const reason = raw.trim().toLowerCase();
    if (!["spam", "abusive", "misleading", "other"].includes(reason)) {
      toast.error("Choose spam, abusive, misleading or other."); return;
    }
    try {
      const tokenResponse = await fetch(`${API}/api/auth/token`, { credentials: "include", cache: "no-store" });
      const token = await tokenResponse.json().catch(() => null);
      if (!tokenResponse.ok || !token?.token) throw new Error("Please sign in to report a review.");
      const response = await fetch(`${API}/api/commerce/reviews/${encodeURIComponent(reviewId)}/report`, {
        method: "POST", credentials: "include",
        headers: { Authorization: `Bearer ${token.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || "Could not report review.");
      toast.success("Review report submitted to the administrator.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not report review."); }
  }

  async function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reviewSaving) return;
    setReviewSaving(true);
    try {
      const sessionResponse = await fetch(`${API}/api/auth/get-session`, { credentials: "include", cache: "no-store" });
      const session = await sessionResponse.json().catch(() => null);
      if (!session?.user || !sessionResponse.ok) {
        router.push("/sign-in");
        throw new Error("Sign in to review your delivered order.");
      }
      const tokenResponse = await fetch(`${API}/api/auth/token`, { credentials: "include", cache: "no-store" });
      const tokenData = await tokenResponse.json().catch(() => null);
      if (!tokenResponse.ok || !tokenData?.token) throw new Error("Please sign in again.");
      const response = await fetch(`${API}/api/commerce/reviews`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenData.token}` },
        body: JSON.stringify({ itemId: id, rating, comment: comment.trim() }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success) throw new Error(payload?.message ?? "Review could not be saved.");
      toast.success("Thanks for reviewing this pizza!");
      setComment("");
      await reloadReviews();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Review failed."); }
    finally { setReviewSaving(false); }
  }

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#080808] text-white"><LoaderCircle className="animate-spin text-red-500" size={40} /></main>;
  if (error || !item) return <main className="grid min-h-screen place-items-center bg-[#080808] text-white"><div className="text-center"><Pizza className="mx-auto mb-4 text-red-500" size={60}/><h1 className="text-2xl font-bold">{error || "Pizza unavailable"}</h1><Link href="/menu" className="mt-5 inline-block text-red-300">Back to menu</Link></div></main>;

  return <div className="min-h-screen bg-[#080808] text-white">
    <header className="sticky top-0 z-40 border-b border-[#351010] bg-[#0B0B0B]">
      <nav className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-3 px-5">
        <Link href="/" className="font-serif text-3xl font-bold">Pizza<span className="text-[#E51B23]">Hub.</span></Link>
        <div className="flex items-center gap-5 text-sm font-semibold">
          <Link href="/menu" className="inline-flex items-center gap-2 hover:text-red-400"><ArrowLeft size={17} /> Browse menu</Link>
          <Link href="/cart" className="inline-flex items-center gap-2 rounded-lg bg-[#C9151B] px-4 py-3"><ShoppingCart size={18}/> View Cart</Link>
        </div>
      </nav>
    </header>
    <main className="mx-auto max-w-7xl px-5 py-10">
      <div className="grid items-start gap-10 lg:grid-cols-2">
        <section>
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-[#351010] bg-[#141414]">
            {images[selectedImage] && !imageFailed ?
              <img src={images[selectedImage]} alt={item.itemName} onError={() => setImageFailed(true)} className="h-full w-full object-cover" /> :
              <div className="grid h-full place-items-center"><Pizza size={70} className="text-red-500" /></div>}
          </div>
          {images.length > 1 && <div className="mt-3 flex flex-wrap gap-3">{images.map((image, i) => <button type="button" aria-label={`View image ${i + 1}`} key={`${image}-${i}`} onClick={() => { setSelectedImage(i); setImageFailed(false); }} className={`h-20 w-24 overflow-hidden rounded-lg border-2 ${selectedImage === i ? "border-red-500" : "border-[#351010]"}`}><img src={image} alt="" className="h-full w-full object-cover" /></button>)}</div>}
        </section>
        <section>
          <span className="rounded-full bg-[#271010] px-4 py-2 text-sm text-red-300">{item.category}</span>
          <h1 className="mt-5 font-serif text-4xl font-extrabold sm:text-5xl">{item.itemName}</h1>
          <p className="mt-4 text-3xl font-bold text-red-400">{money(item.price)}</p>
          <p className="mt-4 leading-7 text-gray-300">{item.description}</p>
          <div className="my-6 space-y-3 border-y border-[#351010] py-5 text-gray-300">
            <p className="flex items-center gap-3"><Store className="text-red-400" size={20} />{vendorName}</p>
            <p className="flex items-center gap-3"><MapPin className="text-red-400" size={20} />{item.location || "Location not provided"}</p>
            <p className="flex items-center gap-3"><ShieldCheck className="text-red-400" size={20} />Approved menu item</p>
            <p className="flex items-center gap-2"><RatingStars value={summary.average} />{summary.average} / 5 ({summary.count} reviews)</p>
          </div>
          <section className="rounded-2xl border border-[#351010] bg-[#141414] p-6">
            {restaurant && <p className="mb-4 rounded-lg border border-[#351010] p-3 text-sm text-gray-300">Restaurant hours: {restaurant.openTime}–{restaurant.closeTime} (Dhaka){restaurant.notice ? ` · ${restaurant.notice}` : ""}{!restaurant.acceptingOrders && <strong className="mt-2 block text-red-300">Not accepting orders</strong>}</p>}
            <h2 className="text-2xl font-bold">{isPizza ? "Customize your pizza" : "Choose your quantity"}</h2>
            {isPizza && <p className="mt-2 text-sm text-gray-400">Choose size, crust, half-and-half and toppings. Prices apply per pizza.</p>}
            {isPizza && <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">Pizza size
                <select value={size} onChange={(e) => setSize(e.target.value as PizzaSize)} className="mt-2 w-full rounded-lg border border-[#351010] bg-black p-3 text-white">
                  {SIZE_OPTIONS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold">Crust
                <select value={crust} onChange={(e) => setCrust(e.target.value as PizzaCrust)} className="mt-2 w-full rounded-lg border border-[#351010] bg-black p-3 text-white">
                  {CRUST_OPTIONS.map((x) => <option key={x.id} value={x.id}>{x.label} {x.price ? `(+${money(x.price)})` : ""}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold sm:col-span-2">Half-and-half pizza (optional)
                <select value={halfItemId} onChange={(e) => setHalfItemId(e.target.value)} className="mt-2 w-full rounded-lg border border-[#351010] bg-black p-3 text-white">
                  <option value="">Whole {item.itemName}</option>
                  {halfOptions.map((x) => <option key={x.itemId} value={x.itemId}>Half {item.itemName} + half {x.itemName}</option>)}
                </select>
              </label>
            </div>}
            {isPizza && (!extrasReady ? <p className="mt-5 text-amber-300">Extra options are not available. Check server connection.</p> :
              <div className="mt-5 grid gap-3 sm:grid-cols-2">{extras.map((extra) => <label key={extra.id} className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#351010] p-3">
                <span className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={restaurant?.unavailableExtras?.includes(extra.id)} checked={selectedExtras.includes(extra.id)} onChange={(event) => setSelectedExtras((current) => event.target.checked ? [...current, extra.id] : current.filter((id) => id !== extra.id))} className="accent-red-600" />{extra.label}{restaurant?.unavailableExtras?.includes(extra.id) ? " (Sold out)" : ""}</span>
                <span className="whitespace-nowrap text-sm text-red-400">+{money(extra.price)}</span>
              </label>)}</div>)}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-5 border-t border-[#351010] pt-5">
              <div><p className="mb-2 text-sm font-semibold text-gray-300">Quantity</p><div className="flex items-center gap-3"><button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="rounded-lg border border-[#555] p-2"><Minus size={18} /></button><strong>{quantity}</strong><button type="button" aria-label="Increase quantity" onClick={() => setQuantity((q) => Math.min(20, q + 1))} className="rounded-lg border border-[#555] p-2"><Plus size={18} /></button></div></div>
              <div className="text-right"><p className="text-sm text-gray-400">Item total</p><strong className="text-3xl text-red-400">{money(unitPrice * quantity)}</strong></div>
            </div>
            <button type="button" disabled={!extrasReady || restaurant?.acceptingOrders === false} onClick={addPizza} className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-[#C9151B] px-5 py-4 font-bold hover:bg-[#E51B23] disabled:opacity-50"><ShoppingCart size={21} /> Add to Cart</button>
            <p className="mt-3 text-center text-sm text-gray-400">Choose more pizzas from the menu, then checkout once.</p>
          </section>
        </section>
      </div>
      <section id="reviews" className="mt-14 scroll-mt-24 border-t border-[#351010] pt-10">
        <h2 className="text-3xl font-extrabold">Customer Reviews</h2>
        <p className="mt-2 flex items-center gap-3 text-gray-300"><RatingStars value={summary.average} /> {summary.average} / 5 from {summary.count} verified customers</p>
        <div className="mt-7 grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">{reviews.length ? reviews.map((review) => <article key={review._id} className="rounded-xl border border-[#351010] bg-[#141414] p-5"><div className="flex justify-between gap-3"><strong>{review.customerName}</strong><RatingStars value={review.rating} /></div><p className="mt-2 flex items-center gap-2 text-xs text-green-400"><CheckCircle size={13}/> Verified purchase</p><p className="mt-3 text-gray-300">{review.comment}</p><button type="button" onClick={() => void reportReview(review._id)} className="mt-3 text-xs text-red-300 underline">Report review</button><time className="mt-3 block text-xs text-gray-500">{new Date(review.updatedAt).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })}</time></article>) : <p className="text-gray-400">No customer reviews yet.</p>}</div>
          <form onSubmit={saveReview} className="h-fit space-y-4 rounded-xl border border-[#351010] bg-[#141414] p-6"><h3 className="text-xl font-bold">Write a review</h3><p className="text-sm text-gray-400">Only customers with a delivered order containing this pizza can post or update a review.</p><div role="group" aria-label="Rating" className="flex gap-2">{[1,2,3,4,5].map((value) => <button key={value} type="button" aria-label={`${value} stars`} aria-pressed={rating === value} onClick={() => setRating(value)}><Star className={value <= rating ? "fill-amber-400 text-amber-400" : "text-gray-600"} size={27}/></button>)}</div><label className="block text-sm font-bold">Your experience<textarea value={comment} minLength={10} maxLength={1000} required rows={5} onChange={(event) => setComment(event.target.value)} placeholder="How was the pizza?" className="mt-2 w-full rounded-xl border border-[#351010] bg-black p-3 text-white" /></label><button disabled={reviewSaving} className="rounded-xl bg-[#C9151B] px-6 py-3 font-bold disabled:opacity-50">{reviewSaving ? "Saving..." : "Submit Review"}</button></form>
        </div>
      </section>
    </main>
    <footer className="mt-14 border-t border-[#351010] bg-[#0B0B0B] p-7 text-center text-gray-400">© {new Date().getFullYear()} PizzaHub</footer>
  </div>;
}
