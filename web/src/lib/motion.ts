/** Damped spring settings: stiffness, damping and mass, as in a physics spring. */
export interface Spring {
  stiffness: number;
  damping: number;
  mass: number;
}

export const SPRING_SNAPPY: Spring = { stiffness: 320, damping: 26, mass: 1 };
export const SPRING_SOFT: Spring = { stiffness: 170, damping: 22, mass: 1 };
export const SPRING_BOUNCY: Spring = { stiffness: 260, damping: 15, mass: 1 };

/** Simulates a spring from 0 to 1 and returns its samples until it settles, plus the time it took. */
export function springSamples(spring: Spring, step = 1 / 120): { values: number[]; seconds: number } {
  let x = 0;
  let v = 0;
  const values = [0];
  for (let t = 0; t < 3; t += step) {
    const force = -spring.stiffness * (x - 1) - spring.damping * v;
    v += (force / spring.mass) * step;
    x += v * step;
    values.push(x);
    if (t > 0.1 && Math.abs(x - 1) < 0.001 && Math.abs(v) < 0.01) break;
  }
  values[values.length - 1] = 1;
  return { values, seconds: values.length * step };
}

/** A CSS `linear()` easing that follows the spring, thinned to about `points` stops. */
export function springEasing(spring: Spring, points = 40): { easing: string; ms: number } {
  const { values, seconds } = springSamples(spring);
  const every = Math.max(1, Math.floor(values.length / points));
  const kept = values.filter((_, i) => i % every === 0 || i === values.length - 1);
  return { easing: `linear(${kept.map((v) => +v.toFixed(4)).join(", ")})`, ms: Math.round(seconds * 1000) };
}

/** Custom properties for the three springs, with a cubic-bezier fallback for browsers without linear(). */
export function springCss(): string {
  const entries = Object.entries({ snappy: SPRING_SNAPPY, soft: SPRING_SOFT, bouncy: SPRING_BOUNCY });
  const vars = entries.map(([name, s]) => {
    const { easing, ms } = springEasing(s);
    return `--spring-${name}:${easing};--spring-${name}-ms:${ms}ms;`;
  });
  const fallback = entries.map(([name]) => `--spring-${name}:cubic-bezier(0.34,1.36,0.64,1);`).join("");
  return `:root{${fallback}}@supports (transition-timing-function: linear(0, 1)){:root{${vars.join("")}}}`;
}
