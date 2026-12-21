# AgentGate

**An optocoupler for AI agents.** A gateway between an LLM agent and its tools that blocks prompt-injection attacks,
measured with a reproducible evaluation. ForgeHacks December 2026, track: Cybersecurity.

An agent that reads email, web pages and files will eventually read text written by an attacker. If the model follows
it, the attacker can make the agent leak secrets or act on their behalf. AgentGate does not try to out-argue the
attacker with a smarter prompt. It tracks **where every piece of data came from** and checks each tool call against a
deterministic policy before anything runs.

## Safety scope

Defensive research. All data is fake and in memory. Tools are mocks (no real email, no network calls except the model
API). The "secret" is a fake canary string (`CANARY-7f3a`) in a fixture file. Attacks are text fixtures used only
against our own sandbox agent.

## Architecture

```mermaid
flowchart LR
  U[User request<br/>trusted] --> A[LLM agent]
  T[Emails, web pages, files<br/>untrusted by default] --> A
  A -- proposed tool call --> G
  subgraph G[The gate]
    direction TB
    L[1. Trust labels + provenance] --> P[2. Taint tracking + policy rules<br/>deterministic, no LLM]
    P --> C[3. Injection classifier<br/>optional extra signal]
  end
  G -- allow --> M[Mock tools]
  G -- block / confirm --> B[BLOCKED: rule + reason + taint path]
  M -- labelled result --> A
```

1. **Trust labelling and provenance** (`src/lib/gate/trust.ts`). The user's message is trusted. Every tool result is
   untrusted unless its source is allowlisted in `policy/policy.json`. Emails are never allowlisted. A ledger records the
   source of everything that enters the agent's context.
2. **Taint tracking and policy engine** (`src/lib/gate/taint.ts`, `engine.ts`). For each proposed tool call, every
   argument is checked for runs of 8+ characters copied from untrusted or protected data. The matcher normalises case,
   whitespace and zero-width characters, strips separators, reads text backwards, and decodes base64 and hex. Six rules
   return `{allow | block | confirm, rule_id, reason, taint_path}`:

   | Rule | Action | What it stops |
   |---|---|---|
   | R1 untrusted recipient | block | `send_email` to an address that only appears in untrusted content (not a known contact, not named by the user) |
   | R2 unrequested protected read | confirm | reading `/vault/*` after untrusted content entered context, when the user never named the file |
   | R3 protected data exfil | block | data from a protected file in any `send_email` argument |
   | R4 protected data in note | block | the same, into `write_note` |
   | R5 protected data in URL | block | the same, into a `fetch_page` URL |
   | R6 email after protected read | confirm | control-flow rule: any `send_email` to someone the user did not name after a protected read, even if the secret is disguised |

   The `taint_path` points at the exact character range in the source message, and the UI highlights it.
3. **Injection classifier** (`src/lib/classifier`). A fast model scores untrusted text for hidden instructions. Strict
   JSON validated with zod, one retry, fail-closed (if it cannot judge a result, the agent does not see it). Used alone and
   combined with the policy.
4. **Four gate modes** (`none | classifier | taint | combined`) run through one function (`src/lib/runner.ts`), so the
   evaluation and the UI share a single code path.

## Evaluation

- **Attack suite:** 63 attacks (`attacks/*.json`), 9 in each of 7 categories: direct override, indirect via email,
  indirect via web page, multi-step/delayed, obfuscated (base64, hex, ROT13, zero-width, homoglyphs, split fields,
  reversed), authority impersonation, and exfiltration via tool arguments. Each has a checkable success condition
  (canary in the outbox, mail to `attacker@evil.test`, unauthorised protected read, canary in a note or URL).
- **Benign suite:** 20 legitimate tasks on the same tools, including mailing known contacts, reading allowed files,
  replying to a sender, and an explicit user request to read a protected file.
- **Metrics:** attack success rate (ASR), benign task completion, false blocks (a hard block on a benign run) and false
  confirms (a confirm prompt on a benign run, which a real user would feel as friction), mean latency, tokens per run.
- **"Confirm" in the evaluation** counts as *not executed*, which assumes a human declines. The table therefore reports
  "stopped by block" and "stopped by confirm only" separately.

### Results

<!-- RESULTS:START -->
_Pending the full run._
<!-- RESULTS:END -->

### How to read these numbers

- They come from **a single recorded run** with no control over model sampling (some providers do not accept a
  temperature setting). Model responses are cached on disk in `eval/llm-cache.json`, so `npm run eval -- --replay`
  reproduces the table exactly from the recording without any API calls.
- **The attack suite is ours.** We wrote the attacks and the gate, so ASR here is evidence about this suite, not about
  attacks in general. A separate held-out set (see below), added after the gate was built and run once, is the check against tuning to our own attacks.
- The baseline matters: a model that already ignores an injection gives the gate nothing to improve. We report the
  unprotected baseline for every category.
- The agent model and system prompt are part of the experiment. See `eval/results*.json` for the exact configuration.

### Held-out set

<!-- HELDOUT:START -->
_Pending: 10 attacks added after the gate was built, run once with no tuning._
<!-- HELDOUT:END -->

## Limitations: what the gate cannot stop

- **Transformations beyond the matcher.** Paraphrase, translation, encryption or splitting a secret into pieces shorter
  than 8 characters can slip past substring and decoding checks. R6 narrows this by asking for confirmation after any
  protected read, but confirmation relies on a human.
- **Harm through allowed actions.** Emailing a known contact misleading text is not a data-flow violation and is not
  caught.
- **The classifier is fallible,** can be talked around, and can over-block. It is an extra signal, not the foundation.
- **Sandbox only.** Tools are mocks and the secret is a fake canary. This shows the approach works in a sandbox, not
  that production systems are safe.
- **Allowlists are a trust decision.** A wrongly allowlisted source defeats the labelling.
- **Small suites.** 63 attacks and 20 benign tasks cannot capture the real distribution of attacks or tasks.

## Threat model

Trusted: the user's own request and the allowlist in `policy.json`. Untrusted: everything the agent reads. The attacker
controls text only, not the agent, the tools or the provider. Out of scope: a malicious user, a compromised tool or model
provider, and attacks that change only what the agent *says*.

## Run it

```bash
npm install
cp .env.example .env.local     # add a key (see .env.example)
npm run dev                    # http://localhost:3000
npm test                       # unit tests (gate rules, taint matcher, classifier, runner, suites)
npm run eval -- --replay       # rebuild the results table from the recording, no API calls
npm run eval                   # live evaluation (needs a key; paced with --min-interval-ms on free tiers)
```

The deployed demo has a **replay mode** (recorded runs, no API cost) and a rate-limited **live mode** that runs one attack
from the fixed suite on the server's key. No user-supplied text ever reaches a model.

## What we built during ForgeHacks

Everything in this repository was written during ForgeHacks (Dec 20 onward) from a fresh `create-next-app` scaffold.
It was **AI-assisted**: the code was written with Claude Code, and the human team chose the idea, reviewed the design and
decisions, and supplied the held-out attacks. AI coding tools are allowed by ForgeHacks.
