import type { ProviderName } from "@sq/shared";
import { config } from "../config";
import { demoProvider } from "./demo";
import type { AIProvider } from "./types";

/** Real providers register themselves here when their API key is set (see providers.ts). */
const registry = new Map<ProviderName, AIProvider>([["demo", demoProvider]]);

export function registerProvider(p: AIProvider) {
  registry.set(p.name, p);
}

export function availableProviders() {
  return [...registry.values()].map((p) => ({ name: p.name, label: p.label }));
}

export function getProvider(name: ProviderName) {
  return registry.get(name);
}

export function hasProvider(name: string): name is ProviderName {
  return registry.has(name as ProviderName);
}

/**
 * Run an AI task with fallback: the preferred provider, then every other configured provider,
 * then demo mode, so the game never breaks because one API is down or a key is missing.
 */
export async function withAI<T>(
  preferred: string | null | undefined,
  task: (p: AIProvider) => Promise<T>,
  opts: { allowDemo?: boolean } = {},
): Promise<{ result: T; provider: ProviderName; fellBack: boolean; errors: string[] }> {
  const order: AIProvider[] = [];
  const wanted = preferred ?? config.ai.provider;
  const pref = wanted ? registry.get(wanted as ProviderName) : undefined;
  if (pref && (opts.allowDemo !== false || pref.name !== "demo")) order.push(pref);
  for (const p of registry.values()) if (p.name !== "demo" && !order.includes(p)) order.push(p);
  if (opts.allowDemo !== false && !order.includes(demoProvider)) order.push(demoProvider);

  const errors: string[] = [];
  for (const p of order) {
    try {
      const result = await task(p);
      return { result, provider: p.name, fellBack: !!pref && p !== pref, errors };
    } catch (e) {
      errors.push(`${p.name}: ${(e as Error).message}`);
      console.warn(`[ai] ${p.name} failed:`, (e as Error).message);
    }
  }
  throw Object.assign(new Error("Every AI provider failed."), { errors });
}
