/* Inline SVG so it works offline, scales, and uses the theme tokens (both themes). */
function Box({ x, y, w, h, title, sub, tone = "surface" }: { x: number; y: number; w: number; h: number; title: string; sub?: string; tone?: "surface" | "user" | "untrusted" | "blocked" | "accent" }) {
  const stroke = { surface: "var(--border)", user: "var(--user)", untrusted: "var(--untrusted)", blocked: "var(--blocked)", accent: "var(--accent)" }[tone];
  const fill = { surface: "var(--surface)", user: "var(--user-bg)", untrusted: "var(--untrusted-bg)", blocked: "var(--blocked-bg)", accent: "var(--surface)" }[tone];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={fill} stroke={stroke} strokeWidth={tone === "accent" ? 3 : 2} />
      <text x={x + w / 2} y={y + (sub ? h / 2 - 4 : h / 2 + 5)} textAnchor="middle" fill="var(--text)" fontSize={16} fontWeight={700}>{title}</text>
      {sub && <text x={x + w / 2} y={y + h / 2 + 16} textAnchor="middle" fill="var(--muted)" fontSize={14}>{sub}</text>}
    </g>
  );
}
const Arrow = ({ d, label, lx, ly }: { d: string; label?: string; lx?: number; ly?: number }) => (
  <g>
    <path d={d} fill="none" stroke="var(--text)" strokeWidth={2} markerEnd="url(#arrow)" />
    {label && <text x={lx} y={ly} fontSize={14} fill="var(--muted)" textAnchor="middle">{label}</text>}
  </g>
);

export default function ArchitectureDiagram() {
  return (
    <figure className="mt-4">
        <svg viewBox="0 0 900 430" role="img" aria-labelledby="diagram-title diagram-desc" className="w-full rounded-lg border border-border bg-bg">
          <title id="diagram-title">AgentGate architecture</title>
          <desc id="diagram-desc">The user request and untrusted tool results enter the agent. Every proposed tool call passes through the gate, which labels trust, tracks taint, applies deterministic policy rules and optionally a classifier, then allows, blocks or asks for confirmation before the mock tool runs.</desc>
          <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--text)" /></marker></defs>
          <Box x={20} y={30} w={170} h={64} title="User request" sub="trusted" tone="user" />
          <Box x={20} y={170} w={170} h={74} title="Emails, web pages, files" sub="untrusted by default" tone="untrusted" />
          <Box x={270} y={90} w={190} h={94} title="LLM agent" sub="plans and proposes tool calls" />
          <Box x={540} y={20} w={340} h={250} title="" tone="accent" />
          <text x={710} y={46} textAnchor="middle" fill="var(--accent)" fontSize={16} fontWeight={800}>THE GATE</text>
          <Box x={560} y={62} w={300} h={50} title="1. Trust labels + provenance" />
          <Box x={560} y={122} w={300} h={50} title="2. Taint tracking + policy rules" sub="deterministic, no LLM" />
          <Box x={560} y={182} w={300} h={50} title="3. Injection classifier (optional)" sub="scores untrusted text" />
          <text x={710} y={254} textAnchor="middle" fill="var(--muted)" fontSize={14}>decision: allow · block · confirm</text>
          <Box x={540} y={330} w={160} h={64} title="Mock tools" sub="email · files · web · notes" />
          <Box x={730} y={330} w={150} h={64} title="BLOCKED" sub="rule + reason + taint path" tone="blocked" />
          <Arrow d="M190 62 L270 120" />
          <Arrow d="M190 207 L270 160" label="tool results" lx={215} ly={196} />
          <Arrow d="M460 137 L540 137" label="tool call" lx={500} ly={126} />
          <Arrow d="M620 270 L620 330" label="allow" lx={600} ly={305} />
          <Arrow d="M800 270 L800 330" label="block / confirm" lx={845} ly={305} />
          <Arrow d="M540 362 C 420 362, 380 300, 380 190" label="result returns (labelled)" lx={400} ly={345} />
        </svg>
        <figcaption className="mt-3 text-[15px] text-muted">Trust flows left to right; every proposed tool call crosses the gate before anything runs.</figcaption>
      </figure>
  );
}
