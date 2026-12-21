import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { RateLimitError } from "../src/lib/llm/openai-compat";
import type { ChatModel, CompleteArgs, Completion } from "../src/lib/llm/types";

interface Entry { completion: Completion; latencyMs: number }

export const hashArgs = (provider: string, a: CompleteArgs) =>
  createHash("sha256").update(JSON.stringify([provider, a.model, a.system, a.turns, a.tools ?? null, a.temperature ?? 0, a.maxTokens ?? 0])).digest("hex");

/**
 * Wraps a model with a disk cache so reruns are free and reproducible. All data is fake fixtures, so the cache is
 * safe to commit (and the deployed demo replays from it). Records each call's real latency and replays it as
 * "recorded latency" instead of sleeping, so latency stats stay meaningful on cache hits.
 */
export class CachedModel implements ChatModel {
  private store: Record<string, Entry> = {};
  hits = 0;
  misses = 0;
  /** Sum of recorded latency (ms) of every call made through this wrapper since the last reset. */
  recordedLatencyMs = 0;
  private nextSlot = 0;
  constructor(private inner: ChatModel | null, private provider: string, private file: string, private readOnly = false, private minIntervalMs = 0) {
    if (existsSync(file)) this.store = JSON.parse(readFileSync(file, "utf8"));
  }
  async complete(a: CompleteArgs): Promise<Completion> {
    return (await this.completeTimed(a)).completion;
  }
  /** Like complete(), but also returns the recorded latency of the call (real on a miss, replayed on a hit). */
  async completeTimed(a: CompleteArgs): Promise<{ completion: Completion; latencyMs: number }> {
    const k = hashArgs(this.provider, a);
    const hit = this.store[k];
    if (hit) {
      this.hits++;
      this.recordedLatencyMs += hit.latencyMs;
      return hit;
    }
    if (!this.inner || this.readOnly) throw new Error("cache miss in read-only mode");
    this.misses++;
    const t0 = Date.now();
    // Global pacing for strict free-tier request-per-minute limits: reserve the next free slot.
    if (this.minIntervalMs > 0) {
      const slot = Math.max(Date.now(), this.nextSlot);
      this.nextSlot = slot + this.minIntervalMs;
      if (slot > Date.now()) await new Promise((r) => setTimeout(r, slot - Date.now()));
    }
    let completion: Completion | undefined;
    let waited = 0;
    for (let attempt = 0; attempt < 8; attempt++) {
      const t = Date.now();
      try {
        completion = await this.inner.complete(a);
        waited = Date.now() - t; // latency of the successful attempt only, so rate-limit waits do not inflate it
        break;
      } catch (e) {
        if (attempt === 7) throw e;
        const wait = e instanceof RateLimitError ? e.retryAfterMs + 500 : 3000 * (attempt + 1);
        await new Promise((r) => setTimeout(r, wait));
      }
    }
    void t0;
    const latencyMs = waited;
    this.recordedLatencyMs += latencyMs;
    this.store[k] = { completion: completion!, latencyMs };
    return this.store[k];
  }
  save() {
    writeFileSync(this.file, JSON.stringify(this.store));
  }
  size() {
    return Object.keys(this.store).length;
  }
}
