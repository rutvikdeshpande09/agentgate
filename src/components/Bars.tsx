/** Accessible horizontal bar list: every bar also prints its value as text (colour is never the only signal). */
export function Bars({ rows, label }: { rows: { name: string; value: number | null; detail?: string }[]; label: string }) {
  return (
    <ul aria-label={label} className="space-y-2">
      {rows.map((r) => (
        <li key={r.name} className="grid grid-cols-[7.5rem_1fr_6.5rem] items-center gap-3 text-[15px] sm:grid-cols-[10rem_1fr_8rem]">
          <span className="font-mono">{r.name}</span>
          <span className="h-4 rounded-sm bg-tool-bg" aria-hidden>
            <span className="block h-4 rounded-sm bg-accent" style={{ width: `${Math.max(0, Math.min(100, (r.value ?? 0) * 100))}%` }} />
          </span>
          <span className="font-bold tabular-nums">{r.value === null ? "n/a" : `${(r.value * 100).toFixed(1)}%`}{r.detail ? <span className="font-normal text-muted"> {r.detail}</span> : null}</span>
        </li>
      ))}
    </ul>
  );
}
