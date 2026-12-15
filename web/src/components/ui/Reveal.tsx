"use client";

import { Children, cloneElement, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { useInView } from "@/lib/hooks";
import styles from "./ui.module.css";

/** Children rise in one after another the first time the group scrolls into view. */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const { ref, inView } = useInView<HTMLDivElement>({ once: true });
  let i = 0;
  const items = Children.map(children, (child) => {
    if (!isValidElement(child)) return child;
    const el = child as ReactElement<{ style?: CSSProperties }>;
    return cloneElement(el, { style: { ...el.props.style, ["--i" as string]: i++ } });
  });
  return (
    <div ref={ref} className={`${styles.reveal} ${inView ? styles.revealIn : ""} ${className ?? ""}`}>
      {items}
    </div>
  );
}
