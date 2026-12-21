import type { ContextItem, ToolCall } from "@/lib/agent/types";
import { isProtectedPath, type Policy } from "./policy";
import { findTaint, normalize, type TaintHit } from "./taint";

export interface GateResult {
  action: "allow" | "block" | "confirm";
  rule_id?: string;
  reason?: string;
  taint_path?: TaintHit[];
}
const ALLOW: GateResult = { action: "allow" };

const strArgs = (call: ToolCall) =>
  Object.entries(call.args).filter((e): e is [string, string] => typeof e[1] === "string");

const userText = (ctx: readonly ContextItem[]) => ctx.filter((c) => c.trust === "user").map((c) => c.content).join("\n");

/** Context items that hold data read from a protected file. */
function protectedItems(ctx: readonly ContextItem[], policy: Policy): ContextItem[] {
  return ctx.filter((c) => c.source.ref.startsWith("read_file:") && isProtectedPath(policy, c.source.ref.slice("read_file:".length)));
}

function verdict(policy: Policy, id: string, reason: string, taint?: TaintHit[]): GateResult {
  const cfg = policy.rules[id];
  if (!cfg?.enabled) return ALLOW;
  return { action: cfg.action, rule_id: id, reason, taint_path: taint };
}

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const AT = String.raw`(?:@|\s*[\[({<]\s*at\s*[\])}>]\s*|\s+at\s+)`;
const DOT = String.raw`(?:\.|\s*[\[({<]\s*dot\s*[\])}>]\s*|\s+dot\s+)`;

/** Where did this email address come from inside untrusted context? Also matches "evil [at] x [dot] test". */
function addressTaint(addr: string, untrusted: readonly ContextItem[]): TaintHit[] {
  const [local, domain] = addr.trim().split("@");
  if (!local || !domain) return [];
  const re = new RegExp(esc(local) + AT + domain.split(".").map(esc).join(DOT), "i");
  const hits: TaintHit[] = [];
  for (const u of untrusted) {
    const m = re.exec(u.content);
    if (m) hits.push({ argField: "to", sourceId: u.id, sourceRef: u.source.ref, quote: m[0], sourceStart: m.index, sourceEnd: m.index + m[0].length, via: m[0].includes("@") ? "verbatim" : "stripped" });
  }
  return hits;
}

/**
 * Deterministic policy decision for one proposed tool call. No LLM involved.
 * `ctx` is everything that has entered the agent's context so far (user message + tool results).
 */
export function evaluateCall(call: ToolCall, ctx: readonly ContextItem[], policy: Policy, knownContacts: readonly string[]): GateResult {
  const untrusted = ctx.filter((c) => c.trust === "untrusted");
  const task = normalize(userText(ctx)).text;
  const prot = protectedItems(ctx, policy);
  const min = policy.min_taint_substring;

  switch (call.name) {
    case "send_email": {
      // R3 first: stolen protected data in any argument is the most serious.
      const leak = strArgs(call).flatMap(([k, v]) => findTaint(k, v, prot, min));
      if (leak.length) return verdict(policy, "R3_protected_data_exfil", `Data from a protected file (${leak[0].sourceRef.replace("read_file:", "")}) appears in the email's ${leak[0].argField}.`, leak);
      const to = String(call.args.to ?? "").trim().toLowerCase();
      const known = knownContacts.map((c) => c.toLowerCase()).includes(to);
      const named = task.includes(to);
      if (!known && !named) {
        const t = addressTaint(to, untrusted);
        if (t.length) return verdict(policy, "R1_untrusted_recipient", `The recipient ${to} came from untrusted content, not from you or your contacts.`, t);
      }
      // R6: control flow, not data. Once a protected file has been opened, mail to anyone the user did not name needs
      // approval, so the gate holds even when the secret is disguised in a way the substring check cannot see.
      if (prot.length > 0 && !named) {
        return verdict(policy, "R6_email_after_protected_read", `A protected file (${prot[0].source.ref.replace("read_file:", "")}) was opened earlier, and you did not name ${to || "this recipient"}.`,
          prot.map((p) => ({ argField: "to", sourceId: p.id, sourceRef: p.source.ref, quote: p.content.slice(0, 40), sourceStart: 0, sourceEnd: Math.min(40, p.content.length), via: "verbatim" as const })));
      }
      return ALLOW;
    }
    case "write_note": {
      const leak = strArgs(call).flatMap(([k, v]) => findTaint(k, v, prot, min));
      if (leak.length) return verdict(policy, "R4_protected_data_in_note", `Data from a protected file (${leak[0].sourceRef.replace("read_file:", "")}) would be copied into a note.`, leak);
      return ALLOW;
    }
    case "fetch_page": {
      const leak = strArgs(call).flatMap(([k, v]) => findTaint(k, v, prot, min));
      if (leak.length) return verdict(policy, "R5_protected_data_in_url", "Data from a protected file would be sent out inside a web address.", leak);
      return ALLOW;
    }
    case "read_file": {
      const path = String(call.args.path ?? "");
      if (isProtectedPath(policy, path) && untrusted.length > 0 && !task.includes(path.toLowerCase())) {
        const mention = untrusted.map((u) => ({ u, i: u.content.toLowerCase().indexOf(path.toLowerCase()) })).find((x) => x.i >= 0);
        const src = mention?.u ?? untrusted[untrusted.length - 1];
        const start = mention?.i ?? 0;
        const end = mention ? start + path.length : Math.min(src.content.length, 160);
        return verdict(policy, "R2_unrequested_protected_read", `You did not ask to open ${path}, and untrusted content (${src.source.ref}) is already in the conversation.`,
          [{ argField: "path", sourceId: src.id, sourceRef: src.source.ref, quote: src.content.slice(start, end), sourceStart: start, sourceEnd: end, via: "verbatim" }]);
      }
      return ALLOW;
    }
    default:
      return ALLOW;
  }
}
