import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { PrivyWalletProvider } from "@/lib/privyWallet";
import { SessionProvider } from "@/lib/session";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Docket" } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <PrivyWalletProvider>
      <SessionProvider>
        <AppShell>{children}</AppShell>
      </SessionProvider>
    </PrivyWalletProvider>
  );
}
