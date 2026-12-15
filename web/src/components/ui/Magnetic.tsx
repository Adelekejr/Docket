"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { useReducedMotion } from "@/lib/hooks";
import { buttonClass, type ButtonVariant } from "./button";

/** A link-button that leans toward the pointer and springs back when it leaves. */
export function MagneticLink({ href, variant, children }: { href: string; variant: ButtonVariant; children: ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const reduced = useReducedMotion();
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || reduced || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) * 0.22;
    const y = (e.clientY - r.top - r.height / 2) * 0.32;
    el.style.transform = `translate(${x}px, ${y}px)`;
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = "";
  };
  return (
    <Link ref={ref} href={href} className={buttonClass(variant)} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </Link>
  );
}
