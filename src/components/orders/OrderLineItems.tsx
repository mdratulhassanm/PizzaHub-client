import Link from "next/link";

interface OrderLine {
  itemId: string;
  itemName: string;
  halfItemId?: string;
  halfName?: string;
  size?: string;
  crust?: string;
  basePrice: number;
  image?: string;
  quantity: number;
  extras: { id: string; label: string; price: number }[];
  unitPrice: number;
  lineTotal: number;
}

export interface MultiPizzaOrder {
  items?: OrderLine[];
  totalQuantity?: number;
  total?: number;
  subtotal?: number;
  discount?: number;
  deliveryFee?: number;
  redeemPoints?: number;
  earnedPoints?: number;
  couponCode?: string;
  currency?: string;
  status?: string;
}

const money = (value: number) => `৳${value.toLocaleString("en-BD")}`;

export default function OrderLineItems({ order, reviewLinks = false }: { order: MultiPizzaOrder; reviewLinks?: boolean }) {
  if (!order.items?.length) return null; // Older single-item orders remain supported.
  return (
    <section className="mt-4 rounded-xl border border-[#351010] bg-[#101010] p-4">
      <h3 className="mb-3 font-bold">Pizzas &amp; Extras</h3>
      <ul className="space-y-3">
        {order.items.map((line, index) => (
          <li key={`${line.itemId}-${index}`} className="flex justify-between gap-4 border-b border-[#351010] pb-3 last:border-0 last:pb-0">
            <div>
              <p className="font-semibold">{line.quantity} × {line.itemName}{line.halfName ? ` + ½ ${line.halfName}` : ""}</p>
              <p className="mt-1 text-xs text-gray-400">{line.size ?? "medium"} · {line.crust ?? "classic"} crust</p>
              <p className="mt-1 text-xs text-gray-400">{line.extras.length ? line.extras.map((extra) => extra.label).join(", ") : "Regular"}</p>
              {reviewLinks && order.status === "delivered" && (
                <Link href={`/menu/${encodeURIComponent(line.itemId)}#reviews`} className="mt-2 inline-block text-xs font-semibold text-red-300 underline">Write review</Link>
              )}
            </div>
            <strong className="whitespace-nowrap text-red-400">{money(line.lineTotal)}</strong>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-1 border-t border-[#351010] pt-3 text-sm">
        {typeof order.subtotal === "number" && <p className="flex justify-between"><span>Food subtotal</span><span>{money(order.subtotal)}</span></p>}
        {!!order.discount && <p className="flex justify-between"><span>{order.couponCode || "Coupon"} discount</span><span>-{money(order.discount)}</span></p>}
        {typeof order.deliveryFee === "number" && <p className="flex justify-between"><span>Delivery fee</span><span>{money(order.deliveryFee)}</span></p>}
        {!!order.redeemPoints && <p className="flex justify-between"><span>Reward points</span><span>-{money(order.redeemPoints)}</span></p>}
        <p className="flex justify-between pt-2 font-bold"><span>{order.totalQuantity} pizzas · Total</span><span className="text-red-400">{money(order.total ?? 0)}</span></p>
        {!!order.earnedPoints && <p className="text-xs text-green-400">+{order.earnedPoints} loyalty points earned</p>}
      </div>
    </section>
  );
}
