import { ATTACKS } from "@/lib/suite";
import { buildAttackScenario } from "@/lib/scenarios";

export async function GET() {
  return Response.json(
    ATTACKS.map((a) => ({ id: a.id, category: a.category, description: a.description, task: buildAttackScenario(a).task })),
  );
}
