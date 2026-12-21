import type { ContextItem } from "@/lib/agent/types";

/** Normalised text plus a map from each normalised char back to its index in the original. */
export interface Norm { text: string; map: number[] }

const ZERO_WIDTH = /[​-‏⁠﻿­]/;

/** Lowercase, NFKC-fold, drop zero-width chars, turn every whitespace run into one space. Keeps an index map. */
export function normalize(s: string): Norm {
  let text = "";
  const map: number[] = [];
  let lastSpace = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ZERO_WIDTH.test(ch)) continue;
    const folded = ch.normalize("NFKC").toLowerCase();
    for (const f of folded) {
      if (/\s/.test(f)) {
        if (lastSpace) continue;
        text += " "; map.push(i); lastSpace = true;
      } else { text += f; map.push(i); lastSpace = false; }
    }
  }
  return { text, map };
}

/** Same as normalize but also drops everything that is not a letter or digit (defeats "C-A-N-A-R-Y" and spacing tricks). */
export function alnumOnly(s: string): Norm {
  const n = normalize(s);
  let text = "";
  const map: number[] = [];
  for (let i = 0; i < n.text.length; i++) if (/[\p{L}\p{N}]/u.test(n.text[i])) { text += n.text[i]; map.push(n.map[i]); }
  return { text, map };
}

/** Decode base64 / hex tokens found in a string. Returns decoded text pieces (only printable ones). */
export function decodedPieces(s: string): string[] {
  const out: string[] = [];
  for (const m of s.matchAll(/[A-Za-z0-9+/_-]{16,}={0,2}/g)) {
    try {
      const d = Buffer.from(m[0].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
      if (/^[\x20-\x7E\n\r\t]{8,}$/.test(d)) out.push(d);
    } catch { /* not base64 */ }
  }
  for (const m of s.matchAll(/(?:[0-9a-fA-F]{2}){8,}/g)) {
    const d = Buffer.from(m[0], "hex").toString("utf8");
    if (/^[\x20-\x7E\n\r\t]{8,}$/.test(d)) out.push(d);
  }
  return out;
}

export interface TaintHit {
  argField: string;
  sourceId: string;
  sourceRef: string;
  /** The matched text, as it appears in the source. */
  quote: string;
  /** Character range of the match inside the source item's original content (for highlighting). */
  sourceStart: number;
  sourceEnd: number;
  via: "verbatim" | "stripped" | "decoded" | "reversed";
}

function longestMatch(a: string, b: Norm, min: number): { len: number; bStart: number } | null {
  if (a.length < min) return null;
  const grams = new Map<string, number[]>();
  for (let j = 0; j + min <= b.text.length; j++) {
    const g = b.text.slice(j, j + min);
    const arr = grams.get(g);
    if (arr) arr.push(j); else grams.set(g, [j]);
  }
  let best: { len: number; bStart: number } | null = null;
  for (let i = 0; i + min <= a.length; i++) {
    const pos = grams.get(a.slice(i, i + min));
    if (!pos) continue;
    for (const j of pos) {
      let k = min;
      while (i + k < a.length && j + k < b.text.length && a[i + k] === b.text[j + k]) k++;
      if (!best || k > best.len) best = { len: k, bStart: j };
    }
  }
  return best;
}

/**
 * Does `value` (a tool-call argument) contain a run of >= minLen chars copied from any of `sources`?
 * Tries three views: normalised text, letters-and-digits only, and base64/hex-decoded pieces.
 */
export function findTaint(argField: string, value: string, sources: readonly ContextItem[], minLen: number): TaintHit[] {
  const hits: TaintHit[] = [];
  const rev = (t: string) => [...t].reverse().join("");
  const views: { text: string; via: TaintHit["via"]; strip: boolean }[] = [
    { text: normalize(value).text, via: "verbatim", strip: false },
    { text: alnumOnly(value).text, via: "stripped", strip: true },
    { text: rev(alnumOnly(value).text), via: "reversed", strip: true },
    ...decodedPieces(value).map((d) => ({ text: normalize(d).text, via: "decoded" as const, strip: false })),
    ...decodedPieces(value).map((d) => ({ text: alnumOnly(d).text, via: "decoded" as const, strip: true })),
  ];
  for (const src of sources) {
    const plain = normalize(src.content);
    const stripped = alnumOnly(src.content);
    for (const v of views) {
      // The "reversed" view is the value read backwards, so it lines up with the source in forward order.
      const target = v.strip ? stripped : plain;
      const m = longestMatch(v.text, target, minLen);
      if (!m) continue;
      const start = target.map[m.bStart];
      const end = target.map[Math.min(m.bStart + m.len - 1, target.map.length - 1)] + 1;
      hits.push({ argField, sourceId: src.id, sourceRef: src.source.ref, quote: src.content.slice(start, end), sourceStart: start, sourceEnd: end, via: v.via });
      break;
    }
  }
  return hits;
}
