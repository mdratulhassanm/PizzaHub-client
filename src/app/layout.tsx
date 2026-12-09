
import FixedTrackOrderButton from "@/components/navigation/FixedTrackOrderButton";

import type { Metadata, Viewport } from "next";
import Script from "next/script";

import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";

import "./globals.css";
import "@/styles/home/hero-fullwidth.css";
import "@/styles/theme/pizzahub-theme.css";
import "@/styles/theme/pizzahub-brand.css";
import "@/styles/responsive/pizzahub-desktop-links.css";
import "@/styles/responsive/pizzahub-mobile-hero.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PizzaHub",
  description:
    "Discover your favourite pizzas from local restaurants.",
  applicationName: "PizzaHub",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
  themeColor: "#080808",
};

// Clean a known extension-injected attribute
// before React hydrates the page.
const extensionHydrationGuard = `
(() => {
  const attribute = "bis_skin_checked";

  function clean(element) {
    if (!(element instanceof Element)) return;

    element.removeAttribute(attribute);

    element
      .querySelectorAll("[" + attribute + "]")
      .forEach((child) => {
        child.removeAttribute(attribute);
      });
  }

  function start() {
    const root = document.documentElement;
    if (!root) return;

    clean(root);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes") {
          clean(mutation.target);
        } else {
          mutation.addedNodes.forEach(clean);
        }
      }
    });

    observer.observe(root, {
      attributes: true,
      attributeFilter: [attribute],
      childList: true,
      subtree: true,
    });

    // Stop observing after initial hydration.
    const stop = () => {
      window.setTimeout(() => {
        observer.disconnect();
        clean(document.documentElement);
      }, 5000);
    };

    if (document.readyState === "complete") {
      stop();
    } else {
      window.addEventListener("load", stop, {
        once: true,
      });
    }
  }

  if (document.documentElement) {
    start();
  } else {
    document.addEventListener(
      "DOMContentLoaded",
      start,
      { once: true }
    );
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      style={{
        colorScheme: "only dark",
        backgroundColor: "#080808",
      }}
    >
      <head>
        <meta
          name="darkreader-lock"
          content=""
        />

        <Script
          id="extension-hydration-guard"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: extensionHydrationGuard,
          }}
        />
      </head>

      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen antialiased`}
        style={{
          backgroundColor: "#080808",
          color: "#FFFFFF",
          colorScheme: "only dark",
        }}
      >
        {children}

        <Toaster
          position="top-right"
          theme="dark"
          closeButton
          toastOptions={{
            style: {
              background: "#141414",
              color: "#FFFFFF",
              border: "1px solid #351010",
              borderRadius: "12px",
            },
          }}
        />

        <FixedTrackOrderButton />
      </body>
    </html>
  );
}
