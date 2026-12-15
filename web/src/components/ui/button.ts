import styles from "./ui.module.css";

export type ButtonVariant = "teal" | "ink" | "soft" | "line" | "ghost";

export function buttonClass(variant: ButtonVariant, size?: "small" | "wide"): string {
  return `${styles.btn} ${styles[variant]} ${size ? styles[size] : ""}`;
}
