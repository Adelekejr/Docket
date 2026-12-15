import styles from "./ui.module.css";

const BARS = [0, 8.4, 25.2, 33.6];

/** The stacked ledger-bar D. `build` starts with the bars hidden so a parent can animate them in. */
export function Mark({ dark = false, size = 30, build, id }: { dark?: boolean; size?: number; build?: boolean; id: string }) {
  const ink = dark ? "#fff" : "#09090B";
  const teal = dark ? "#2FD3A8" : "#07705C";
  return (
    <svg
      className={`${styles.mark} ${build ? styles.markBuild : ""}`}
      viewBox="0 0 44 40"
      width={size}
      height={(size * 40) / 44}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={id}>
          <path d="M0 0H14A20 20 0 0 1 14 40H0Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`} fill={ink}>
        {BARS.map((y, i) => (
          <rect key={y} x="0" y={y} width="34" height="6.4" style={{ transitionDelay: `${i * 90}ms` }} />
        ))}
      </g>
      <rect x="4.2" y="16.8" width="35.6" height="6.4" rx=".9" fill={teal} style={{ transitionDelay: "420ms" }} />
    </svg>
  );
}

export function Wordmark({ dark = false, id, size }: { dark?: boolean; id: string; size?: number }) {
  return (
    <span className={styles.wordmark} style={size ? { fontSize: size } : undefined}>
      <Mark dark={dark} id={id} size={size ? size * 1.45 : 30} />
      Docket
    </span>
  );
}
