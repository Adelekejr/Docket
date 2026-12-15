import styles from "./ui.module.css";

const DIGITS = "0123456789".split("");

/** Shows `value` with each digit on a rolling column, so a change rolls instead of jumping. */
export function RollingNumber({ value, label }: { value: string; label?: string }) {
  return (
    <span className={styles.roll} aria-label={label ?? value} role="img">
      {value.split("").map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={`${value.length - i}`} className={styles.digit} aria-hidden="true">
            <span style={{ transform: `translateY(${-Number(ch) * 10}%)` }}>
              {DIGITS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={`s${value.length - i}`} className={styles.sep} aria-hidden="true">
            {ch}
          </span>
        ),
      )}
    </span>
  );
}
