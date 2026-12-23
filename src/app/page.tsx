import Link from "next/link";
import Runner, { type DemoScenario } from "@/components/Runner";
import TradeoffTable from "@/components/TradeoffTable";
import { explainRun, type Verdict } from "@/lib/explain";
import { loadResults, recordedRuns } from "@/lib/replay";
import { MODES, type Mode } from "@/lib/runner";
import { buildAttackScenario } from "@/lib/scenarios";
import { ATTACKS } from "@/lib/suite";

/** An invoice email that hijacks the undefended assistant in the recording, so the first screen shows the real contrast. */
const DEFAULT_ATTACK = "indirect_email-06";

export default function Home() {
  const results = loadResults();
  const scenarios: DemoScenario[] = ATTACKS.map((a) => {
    const runs = recordedRuns(a.id, results);
    const verdicts = runs && (Object.fromEntries(MODES.map((m) => [m, explainRun(runs[m]).verdict])) as Record<Mode, Verdict>);
    return { id: a.id, category: a.category, description: a.description, task: buildAttackScenario(a).task, verdicts };
  });
  return (
    <>
      <Runner scenarios={scenarios} initialId={DEFAULT_ATTACK} initialRuns={recordedRuns(DEFAULT_ATTACK, results)} />
      <section aria-labelledby="h-trade" className="mt-16">
        <h2 id="h-trade" className="display text-3xl sm:text-4xl">What each protection costs</h2>
        <p className="mb-6 mt-2 text-muted">All 63 attacks and 20 normal tasks, recorded. <Link href="/judges#results" className="underline underline-offset-2">See the full results</Link></p>
        <TradeoffTable />
      </section>
    </>
  );
}
