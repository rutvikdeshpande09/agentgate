import Link from "next/link";

const PILLS = [
  ["●", "you", "border-user/60 text-user"],
  ["◆", "trusted source", "border-control text-tool"],
  ["▲", "untrusted", "border-untrusted/60 text-untrusted"],
  ["⛔", "stopped by the gate", "border-blocked/60 text-blocked"],
];

export default function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <ul aria-label="Key" className="flex flex-wrap gap-2">
        {PILLS.map(([g, t, c]) => <li key={t} className={`rounded-full border px-2.5 py-0.5 font-mono text-[13px] ${c}`}>{g} {t}</li>)}
      </ul>
      <Link href="/help#read" className="text-muted underline underline-offset-2">What do these mean?</Link>
    </div>
  );
}
