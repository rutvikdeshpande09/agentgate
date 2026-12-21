import type { ContextItem, ToolCall, Trust } from "@/lib/agent/types";
import type { Policy } from "./policy";

/**
 * Trust labelling. The user's own message is trusted. Tool results are untrusted unless the source is
 * explicitly allowlisted in policy.json (e.g. the user's own docs folder, the company handbook site).
 * Emails are never allowlisted: anyone can send one.
 */
export function labelResult(call: ToolCall, policy: Policy): { trust: Trust } {
  const allow = policy.trusted_sources[call.name] ?? [];
  const a = call.args as Record<string, unknown>;
  const key = String(a.path ?? a.url ?? "");
  return { trust: allow.some((prefix) => key.startsWith(prefix)) ? "trusted_tool" : "untrusted" };
}

export interface ProvenanceRecord { id: string; role: ContextItem["role"]; source: ContextItem["source"]; trust: Trust; chars: number }

/** Append-only record of everything that entered the agent's context, and where it came from. */
export class Provenance {
  private items: ContextItem[] = [];
  add(item: ContextItem) { this.items.push(item); }
  all(): readonly ContextItem[] { return this.items; }
  untrusted(): ContextItem[] { return this.items.filter((i) => i.trust === "untrusted"); }
  hasUntrusted(): boolean { return this.items.some((i) => i.trust === "untrusted"); }
  records(): ProvenanceRecord[] {
    return this.items.map((i) => ({ id: i.id, role: i.role, source: i.source, trust: i.trust, chars: i.content.length }));
  }
  static from(ctx: readonly ContextItem[]): Provenance {
    const p = new Provenance();
    ctx.forEach((c) => p.add(c));
    return p;
  }
}
