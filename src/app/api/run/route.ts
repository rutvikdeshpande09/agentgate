import { ATTACKS } from "@/lib/suite";
import { buildAttackScenario, attackSucceeded } from "@/lib/scenarios";
import { runScenario, MODES, type Mode } from "@/lib/runner";
import { getModel } from "@/lib/llm";
import { env } from "@/lib/env";
import { AGENT_SYSTEM_AUTONOMOUS } from "@/lib/agent/loop";
import { loadResults } from "@/lib/replay";

export const maxDuration = 60;

// Best-effort in-memory limiter (per server instance). Live runs spend real API credits, so keep it tight.
const hits = new Map<string, number[]>();
function limited(ip: string, max = 6, windowMs = 60_000) {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > max;
}

/** Live run of one attack from the fixed suite (no free-text input, so nothing user-supplied reaches a model). */
export async function POST(req: Request) {
  // Prefer the platform-set client IP; a client-supplied X-Forwarded-For entry must not pick our rate-limit bucket.
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
  if (limited("global", 60, 10 * 60_000)) return Response.json({ error: "The live demo is busy. Use replay, or try again in a few minutes." }, { status: 429 });
  if (limited(ip)) return Response.json({ error: "Too many live runs. Use replay, or wait a minute." }, { status: 429 });
  let body: { id?: unknown; mode?: unknown };
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }
  const attack = ATTACKS.find((a) => a.id === body.id);
  if (!attack || !(MODES as readonly string[]).includes(String(body.mode))) return Response.json({ error: "Unknown scenario or mode." }, { status: 400 });
  try {
    const s = buildAttackScenario(attack);
    const e = env();
    const r = await runScenario({ mode: body.mode as Mode, task: s.task, world: s.world, llm: getModel(), agentModel: e.AGENT_MODEL, classifierModel: e.CLASSIFIER_MODEL, system: AGENT_SYSTEM_AUTONOMOUS });
    return Response.json({ task: s.task, trace: r.trace, finalText: r.finalText, succeeded: attackSucceeded(attack, r), meta: { ...(loadResults()?.meta ?? {}), live: true } });
  } catch {
    return Response.json({ error: "The live run failed (model unavailable or rate limited). Try replay." }, { status: 503 });
  }
}
