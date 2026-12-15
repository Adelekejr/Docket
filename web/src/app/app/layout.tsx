import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { SessionProvider } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}
