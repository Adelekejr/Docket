import { HOME } from "@/content/home";
import { MagneticLink } from "../ui/Magnetic";
import { HeroCard } from "./HeroCard";
import s from "./home.module.css";

export function Hero() {
  const h = HOME.hero;
  return (
    <header className={`${s.ink} ${s.hero}`}>
      <div>
        <span className={s.kicker}><i aria-hidden="true" />{h.kicker}</span>
        <h1 className={s.h1}>
          {h.titleLead}
          <em>{h.titleAccent}</em>
        </h1>
        <p className={s.lede}>{h.lede}</p>
        <div className={s.cta}>
          <MagneticLink href="/app/new" variant="teal">{h.primary}</MagneticLink>
          <MagneticLink href="/judge" variant="ghost">{h.secondary}</MagneticLink>
        </div>
        <p className={s.fine}>{h.fine}</p>
      </div>
      <HeroCard />
    </header>
  );
}
