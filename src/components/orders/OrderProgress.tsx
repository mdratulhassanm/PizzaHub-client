"use client";
import { CheckCircle2, Clock3, XCircle } from "lucide-react";
export type OrderStage = "pending" | "accepted" | "preparing" | "baking" | "out_for_delivery" | "delivered" | "rejected" | "cancelled";
export interface ProgressOrder {
  status: OrderStage;
  createdAt: string;
  estimatedMinutes?: number;
  deliveryDate?: string;
  statusHistory?: { status: OrderStage; at: string }[];
}
const stages: { key: OrderStage; title: string; description: string }[] = [
  { key: "pending", title: "Order placed", description: "Waiting for restaurant confirmation." },
  { key: "accepted", title: "Accepted", description: "Restaurant confirmed your order." },
  { key: "preparing", title: "Preparing", description: "Ingredients are being prepared." },
  { key: "baking", title: "Baking", description: "Your pizza is in the oven." },
  { key: "out_for_delivery", title: "Out for delivery", description: "Order is on its way. No GPS location is available." },
  { key: "delivered", title: "Delivered", description: "Enjoy your pizza. You can now leave a review." },
];
const format = (value: string) => new Date(value).toLocaleString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });
export default function OrderProgress({ order }: { order: ProgressOrder }) {
  const terminal = order.status === "rejected" || order.status === "cancelled";
  return <section aria-label="Order progress" className="rounded-xl border border-[#351010] bg-[#141414] p-5">
    <h3 className="text-lg font-bold">Order progress</h3>
    <p className="mt-1 text-sm text-gray-400">Status updates automatically about every 15 seconds while this page is open.</p>
    {order.estimatedMinutes && !terminal && order.status !== "delivered" &&
      <p className="mt-3 rounded-lg border border-amber-800/40 bg-amber-900/10 p-3 text-xs text-amber-200">
        Estimated kitchen preparation: ~{order.estimatedMinutes} min after acceptance. This is not a guaranteed delivery time.
      </p>}
    <ol className="mt-6 space-y-5">
      {stages.map((stage, index) => {
        const log = order.statusHistory?.find((history) => history.status === stage.key);
        // Older orders may have jumped from accepted to delivered; do not claim unrecorded kitchen steps happened.
        const complete = !terminal && (log ? true : !order.statusHistory?.length ? (stage.key === "pending" || stage.key === order.status) : false);
        const at = log?.at ?? (stage.key === "pending" ? order.createdAt : undefined);
        return <li key={stage.key} className="flex gap-3">
          <div aria-hidden="true" className="mt-0.5">{complete ? <CheckCircle2 size={20} className="text-green-400"/> : <Clock3 size={20} className="text-gray-600"/>}</div>
          <div><p className={complete ? "font-semibold text-white" : "text-gray-500"}>{stage.title}</p>
            <p className="text-xs text-gray-400">{stage.description}</p>
            {at && <time className="mt-1 block text-xs text-gray-500">{format(at)}</time>}
          </div>
        </li>;
      })}
      {terminal && <li className="flex gap-3 text-red-300"><XCircle size={20}/><div><strong>{order.status === "rejected" ? "Restaurant rejected the order" : "Order cancelled"}</strong><p className="text-xs">No further delivery steps are scheduled.</p></div></li>}
    </ol>
  </section>;
}
