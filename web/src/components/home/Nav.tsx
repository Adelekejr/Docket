import Link from "next/link";
import { HOME } from "@/content/home";
import { Wordmark } from "../ui/Logo";
import { buttonClass } from "../ui/button";
import s from "./home.module.css";

export function Nav() {
  return (
    <nav className={s.nav} aria-label="Main">
      <Link href="/" aria-label="Docket home"><Wordmark id="nav-mark" size={19} /></Link>
      <div className={s.navLinks}>
        {HOME.nav.links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
      </div>
      <Link href="/app" className={buttonClass("ink", "small")}>{HOME.nav.cta}</Link>
    </nav>
  );
}
