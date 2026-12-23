/* HTML rather than SVG: the text stays readable on a phone, where the stages stack. Matches the order in src/lib/runner.ts. */
const Stage = ({ title, tone, children }: { title: string; tone: string; children: React.ReactNode }) => (
  <li className={`min-w-0 rounded-lg border p-3 ${tone}`}>
    <p className="font-bold leading-snug">{title}</p>
    <p className="mt-1 text-sm text-muted">{children}</p>
  </li>
);
const Check = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <li className="barrier flex min-w-0 items-center rounded-lg p-2">
    <div className="w-full rounded-md bg-bg p-2">
      <p className="font-bold leading-snug text-accent">{title}</p>
      <p className="mt-1 text-sm text-muted">{children}</p>
    </div>
  </li>
);

export default function ArchitectureDiagram() {
  return (
    <figure className="mt-4">
      <ol aria-label="Path from untrusted text to a tool action" className="grid gap-2 lg:grid-cols-[1fr_1.15fr_1fr_1.15fr_1fr]">
        <Stage title="▲ Emails, web pages, files" tone="border-untrusted/60 bg-untrusted-bg">Tool results. Untrusted unless the source is on the allowlist.</Stage>
        <Check title="Gate, way in">Labels the source of every text. The classifier scores it and hides suspected attacks.</Check>
        <Stage title="LLM agent" tone="border-control bg-surface">Reads the text with your request (● trusted) and proposes tool calls. Assumed to be fooled.</Stage>
        <Check title="Gate, way out">Traces each argument back to its source. Six fixed rules decide: allow, block or hold. No AI here.</Check>
        <Stage title="⚙ Tools that act" tone="border-user/60 bg-user-bg">Send email, open files, save notes, fetch pages. Only allowed calls get here.</Stage>
      </ol>
      <figcaption className="mt-3 max-w-3xl text-[15px] text-muted">
        In electronics, an optocoupler passes a signal as light across a gap, so a surge on one side can&rsquo;t reach the other. Here the content crosses, but the authority to act does not.
        Each tool result goes back through the first check.
      </figcaption>
    </figure>
  );
}
