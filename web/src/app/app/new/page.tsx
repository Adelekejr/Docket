import { NewInvoice } from "@/components/app/NewInvoice";
import s from "@/components/app/app.module.css";

export default function NewInvoicePage() {
  return (
    <>
      <div className={s.head}><div><span className="label">Invoices</span><h1 style={{ marginTop: 8 }}>Create an invoice</h1></div></div>
      <NewInvoice />
    </>
  );
}
