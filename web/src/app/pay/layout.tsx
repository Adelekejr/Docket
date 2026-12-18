import { PrivyWalletProvider } from "@/lib/privyWallet";

export default function PayLayout({ children }: { children: React.ReactNode }) {
  return <PrivyWalletProvider>{children}</PrivyWalletProvider>;
}
