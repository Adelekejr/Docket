import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Manrope } from "next/font/google";
import { springCss } from "@/lib/motion";
import "@/styles/globals.css";

const manrope = Manrope({ subsets: ["latin", "latin-ext"], weight: "800", variable: "--font-manrope" });
const inter = Inter({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin", "latin-ext"], weight: ["500", "700"], variable: "--font-jetbrains" });

export const metadata: Metadata = {
  title: { default: "Docket: every Stellar invoice gets its own address", template: "%s · Docket" },
  description: "Every Stellar invoice gets its own address. Stellar Testnet.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#09090B", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${manrope.variable} ${inter.variable} ${mono.variable}`}>
      <head>
        <style>{springCss()}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
