import type { CSSProperties, ReactNode } from "react";
import styles from "./ui.module.css";

export function Skeleton({ w = "100%", h = 16, style }: { w?: number | string; h?: number; style?: CSSProperties }) {
  return <span className={styles.skeleton} style={{ width: w, height: h, ...style }} aria-hidden="true" />;
}

export function Notice({ title, children, tone, action }: { title: string; children?: ReactNode; tone?: "error"; action?: ReactNode }) {
  return (
    <div className={`${styles.notice} ${tone === "error" ? styles.noticeError : ""}`} role={tone === "error" ? "alert" : undefined}>
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}
