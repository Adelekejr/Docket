"use client";

import { useEffect, useState } from "react";
import styles from "./ui.module.css";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      className={`${styles.copy} ${copied ? styles.copied : ""}`}
      aria-label={copied ? "Copied" : label}
      onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}
    >
      <svg className={styles.glyph} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <rect x="5" y="5" width="8.5" height="8.5" rx="2" />
        <path d="M10.5 5V3.5A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5H5" />
      </svg>
      <svg className={styles.done} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 8.5l3.2 3L13 4.5" />
      </svg>
      <span className="sr-only" aria-live="polite">{copied ? "Copied" : ""}</span>
    </button>
  );
}

export function AddressBox({ value, label, className }: { value: string; label: string; className?: string }) {
  return (
    <div className={`${styles.address} ${className ?? ""}`}>
      <span style={{ flex: 1, minWidth: 0 }}>{value}</span>
      <CopyButton text={value} label={label} />
    </div>
  );
}
