"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PackageSearch } from "lucide-react";
import styles from "./FixedTrackOrderButton.module.css";

/** One shared order-tracking entry point across PizzaHub. */
export default function FixedTrackOrderButton() {
  const pathname = usePathname();

  // Hide this shortcut on its destination, where the actual order controls live.
  if (!pathname || pathname === "/track-order" || pathname.startsWith("/track-order/")) {
    return null;
  }

  return (
    <Link href="/track-order" className={styles.button} aria-label="Track your pizza order">
      <PackageSearch aria-hidden="true" size={20} />
      <span>Track Order</span>
    </Link>
  );
}
