import { Hero } from "@/components/home/Hero";
import { Nav } from "@/components/home/Nav";
import { Footer, HowItWorks } from "@/components/home/Sections";
import s from "@/components/home/home.module.css";

export default function Home() {
  return (
    <div className={s.page}>
      <Nav />
      <Hero />
      <HowItWorks />
      <Footer />
    </div>
  );
}
