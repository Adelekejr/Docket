import type { Metadata } from "next";
import Link from "next/link";
import { parsePayLink } from "@docket/client/address";
import { PayPage } from "@/components/pay/PayPage";
import { buttonClass } from "@/components/ui/button";
import styles from "@/components/pay/pay.module.css";

export const metadata: Metadata = { title: "Pay an invoice · Docket", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ contractId: string; invoiceId: string }> }) {
  const { contractId, invoiceId } = await params;
  const link = parsePayLink(contractId, invoiceId);
  if (!link.ok)
    return (
      <main className={styles.page}>
        <section className={styles.center}>
          <h1>This payment link is not valid</h1>
          <p className="muted">A Docket link names a contract (an address that starts with C) and an invoice number. This one does not. Ask whoever sent it for a new link.</p>
          <Link href="/" className={buttonClass("line")}>
            Go to Docket
          </Link>
        </section>
      </main>
    );
  return <PayPage contractId={link.contractId} invoiceId={link.invoiceId.toString()} />;
}
