"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { shortKey } from "@/lib/format";
import { usePrivyWallet } from "@/lib/privyContext";
import { useSession } from "@/lib/session";
import { Wordmark } from "../ui/Logo";
import { WalletButton } from "../wallet/WalletButton";
import { KeeperStatus } from "./KeeperStatus";
import s from "./app.module.css";

const NAV = [
  { href: "/app", label: "Invoices" },
  { href: "/app/deposits", label: "Deposits" },
  { href: "/app/proof", label: "Proof" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { merchant, openStrays, signOut } = useSession();
  const privySignedIn = Boolean(usePrivyWallet()?.state.address);
  const unmatched = openStrays.length;
  const active = (href: string) => (href === "/app" ? path === "/app" || path === "/app/new" : path.startsWith(href));
  return (
    <div className={s.shell}>
      <aside className={`${s.card} ${s.side}`} aria-label="Dashboard">
        <Link href="/" aria-label="Docket home" style={{ padding: "0 8px" }}><Wordmark id="side-mark" /></Link>
        <nav>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`${s.navItem} ${active(n.href) ? s.navOn : ""}`} aria-current={active(n.href) ? "page" : undefined}>
              {n.label}
              {n.href === "/app/deposits" && unmatched > 0 ? <span className={s.count}>{unmatched}</span> : null}
            </Link>
          ))}
        </nav>
        <div className={s.who}>
          <KeeperStatus />
          {privySignedIn && merchant?.kind !== "privy" ? (
            <span className="faint">Wallet <WalletButton look="inline" /></span>
          ) : null}
          {merchant ? (
            <>
              {merchant.kind === "privy" ? (
                <span className="faint">Merchant <WalletButton look="inline" /></span>
              ) : (
                <span className="faint">Merchant <span className="mono" style={{ color: "var(--ink)" }}>{shortKey(merchant.publicKey)}</span></span>
              )}
              <span className="faint">Contract <span className="mono" style={{ color: "var(--ink)" }}>{shortKey(merchant.contractId)}</span></span>
              <button type="button" className={s.linkBtn} onClick={signOut}>
                {merchant.kind === "judge" ? "End Judge Mode" : merchant.kind === "privy" ? "Sign out" : "Disconnect"}
              </button>
            </>
          ) : null}
          <span className={s.chip}><i aria-hidden="true" />Testnet</span>
        </div>
      </aside>
      <div className={s.main}>
        <div className={s.mtop}>
          <Link href="/" aria-label="Docket home"><Wordmark id="top-mark" size={18} /></Link>
          <span className={s.mtopEnd}>
            <WalletButton look="pill" />
            <span className={s.chip}><i aria-hidden="true" />Testnet</span>
          </span>
        </div>
        {children}
      </div>
      <nav className={s.tabbar} aria-label="Dashboard">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`${s.tab} ${active(n.href) ? s.tabOn : ""}`} aria-current={active(n.href) ? "page" : undefined}>
            <i aria-hidden="true" />
            {n.label}{n.href === "/app/deposits" && unmatched > 0 ? ` · ${unmatched}` : ""}
          </Link>
        ))}
      </nav>
    </div>
  );
}
