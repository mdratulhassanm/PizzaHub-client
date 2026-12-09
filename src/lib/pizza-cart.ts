export interface PizzaExtra { id: string; label: string; price: number }
export type PizzaSize = "small" | "medium" | "large";
export type PizzaCrust = "thin" | "classic" | "thick" | "stuffed";
export interface PizzaCartLine {
  key: string;
  itemId: string;
  itemName: string;
  vendorId: string;
  image: string;
  basePrice: number;
  halfItemId?: string;
  halfName?: string;
  halfBasePrice?: number;
  size?: PizzaSize;
  crust?: PizzaCrust;
  extras: PizzaExtra[];
  quantity: number;
}
export const CART_KEY = "pizzahub-cart-v1";
export const cartEvent = "pizzahub-cart-change";
export const SIZE_OPTIONS: { id: PizzaSize; label: string; multiplier: number }[] = [
  { id: "small", label: 'Small (8")', multiplier: 0.8 },
  { id: "medium", label: 'Medium (10")', multiplier: 1 },
  { id: "large", label: 'Large (12")', multiplier: 1.35 },
];
export const CRUST_OPTIONS: { id: PizzaCrust; label: string; price: number }[] = [
  { id: "thin", label: "Thin", price: 0 },
  { id: "classic", label: "Classic", price: 0 },
  { id: "thick", label: "Thick", price: 40 },
  { id: "stuffed", label: "Cheese Stuffed", price: 120 },
];
export function cartKey(itemId: string, extras: PizzaExtra[], size: PizzaSize = "medium", crust: PizzaCrust = "classic", halfItemId = "") {
  return `${itemId}:${halfItemId}:${size}:${crust}:${extras.map((x) => x.id).sort().join(",")}`;
}
export function parseCart(serialized: string): PizzaCartLine[] {
  try {
    const source: unknown = JSON.parse(serialized);
    if (!Array.isArray(source)) return [];
    return source.filter((line): line is PizzaCartLine => {
      if (!line || typeof line !== "object") return false;
      const value = line as Partial<PizzaCartLine>;
      return typeof value.key === "string" && typeof value.itemId === "string" &&
        typeof value.vendorId === "string" && typeof value.itemName === "string" &&
        Number.isFinite(value.basePrice) && (value.basePrice ?? 0) > 0 &&
        Number.isInteger(value.quantity) && (value.quantity ?? 0) >= 1 && (value.quantity ?? 0) <= 20 &&
        (!value.size || SIZE_OPTIONS.some((size) => size.id === value.size)) &&
        (!value.crust || CRUST_OPTIONS.some((crust) => crust.id === value.crust)) &&
        (!value.halfItemId || typeof value.halfBasePrice === "number") &&
        Array.isArray(value.extras) && value.extras.length <= 7 &&
        value.extras.every((extra) => typeof extra.id === "string" && Number.isFinite(extra.price));
    });
  } catch { return []; }
}
export function readCart(): PizzaCartLine[] {
  return typeof window === "undefined" ? [] : parseCart(localStorage.getItem(CART_KEY) ?? "[]");
}
export function saveCart(lines: PizzaCartLine[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CART_KEY, JSON.stringify(lines));
  window.dispatchEvent(new Event(cartEvent));
}
export function addToCart(line: Omit<PizzaCartLine, "key">) {
  const current = readCart();
  if (current.some((entry) => entry.vendorId !== line.vendorId)) {
    throw new Error("Your cart contains another restaurant. Complete that order or clear the cart first.");
  }
  const key = cartKey(line.itemId, line.extras, line.size, line.crust, line.halfItemId);
  const found = current.find((entry) => entry.key === key);
  if ((found?.quantity ?? 0) + line.quantity > 20 || current.reduce((sum, x) => sum + x.quantity, 0) + line.quantity > 50) {
    throw new Error("Limit: 20 per pizza variant and 50 pizzas per order.");
  }
  if (found) found.quantity += line.quantity;
  else current.push({ ...line, key });
  saveCart(current);
}
export function updateCartQuantity(key: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20) throw new Error("Invalid quantity.");
  const next = readCart().map((x) => x.key === key ? { ...x, quantity } : x).filter((x) => x.quantity > 0);
  if (next.reduce((sum, x) => sum + x.quantity, 0) > 50) throw new Error("Limit: 50 pizzas per order.");
  saveCart(next);
}
export function removeCartLine(key: string) { saveCart(readCart().filter((x) => x.key !== key)); }
export function linePrice(line: PizzaCartLine) {
  const size = SIZE_OPTIONS.find((x) => x.id === (line.size ?? "medium")) ?? SIZE_OPTIONS[1];
  const crust = CRUST_OPTIONS.find((x) => x.id === (line.crust ?? "classic")) ?? CRUST_OPTIONS[1];
  return Math.round(((line.basePrice + (line.halfBasePrice ?? line.basePrice)) / 2) * size.multiplier) + crust.price + line.extras.reduce((sum, x) => sum + x.price, 0);
}
export const cartTotal = (lines: PizzaCartLine[]) => lines.reduce((sum, line) => sum + linePrice(line) * line.quantity, 0);
export const money = (value: number) => `৳${value.toLocaleString("en-BD")}`;
export interface PreviousOrderLine {
  itemId: string; itemName: string; image?: string; basePrice: number;
  halfItemId?: string; halfName?: string; halfBasePrice?: number;
  size?: string; crust?: string;
  quantity: number; extras?: PizzaExtra[];
}
export function reorderLines(vendorId: string, lines: PreviousOrderLine[]): void {
  if (!lines.length) throw new Error("This older order cannot be reordered from its saved details.");
  const next = readCart().map((x) => ({ ...x }));
  if (next.some((x) => x.vendorId !== vendorId)) throw new Error("Your cart contains another restaurant. Clear it before reordering.");
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 20 || !Number.isFinite(line.basePrice) || line.basePrice <= 0) {
      throw new Error("Old order details cannot be safely restored.");
    }
    const size = SIZE_OPTIONS.some((x) => x.id === line.size) ? line.size as PizzaSize : "medium";
    const crust = CRUST_OPTIONS.some((x) => x.id === line.crust) ? line.crust as PizzaCrust : "classic";
    const extras = line.extras ?? [];
    const key = cartKey(line.itemId, extras, size, crust, line.halfItemId);
    const found = next.find((x) => x.key === key);
    if (found) found.quantity += line.quantity;
    else next.push({ itemId: line.itemId, itemName: line.itemName, vendorId, image: line.image ?? "", basePrice: line.basePrice,
      halfItemId: line.halfItemId, halfName: line.halfName, halfBasePrice: line.halfBasePrice, size, crust, extras,
      quantity: line.quantity, key });
  }
  if (next.length > 30 || next.some((x) => x.quantity > 20) || next.reduce((sum, x) => sum + x.quantity, 0) > 50) {
    throw new Error("Reorder would exceed the 20-per-variant / 50-pizza limit.");
  }
  // One atomic local-storage write. No partial cart if the request fails validation.
  // Server rechecks availability, vendor settings, topping stock and current prices.
  saveCart(next);
}
