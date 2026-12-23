import { loadResults, recordedRuns } from "@/lib/replay";
import { MODES } from "@/lib/runner";

/** Recorded runs: no model calls, no cost. GET /api/replay?id=direct_override-01&mode=taint (or mode=all for every mode at once) */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("id") ?? "";
  const mode = u.searchParams.get("mode") ?? "";
  if (mode === "all") {
    const runs = recordedRuns(id);
    return runs ? Response.json(runs) : Response.json({ error: "No recorded run for that scenario." }, { status: 404 });
  }
  if (!(MODES as readonly string[]).includes(mode)) return Response.json({ error: "unknown mode" }, { status: 400 });
  const r = loadResults();
  if (!r) return Response.json({ error: "No recorded results yet." }, { status: 404 });
  const t = r.traces[`attack:${id}:${mode}`];
  const run = r.runs.find((x) => x.kind === "attack" && x.id === id && x.mode === mode);
  if (!t || !run) return Response.json({ error: "No recorded run for that scenario." }, { status: 404 });
  return Response.json({ ...t, succeeded: run.ok, meta: r.meta });
}
