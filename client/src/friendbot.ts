import type { NetworkConfig } from "./config.ts";

/** Creates and funds a Testnet account. */
export async function fund(config: NetworkConfig, publicKey: string): Promise<void> {
  const res = await fetch(`${config.friendbotUrl}/?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) throw new Error(`Friendbot refused ${publicKey}: HTTP ${res.status}`);
}
