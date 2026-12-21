"use client";

import { useSyncExternalStore } from "react";

function current(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  const t = document.documentElement.dataset.theme;
  if (t === "light" || t === "dark") return t;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, current, () => "light" as const);
  return (
    <button
      type="button"
      className="rounded-md border border-control px-3 py-1.5 text-[15px] whitespace-nowrap hover:bg-tool-bg"
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      onClick={() => {
        const next = theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        localStorage.setItem("theme", next);
        listeners.forEach((l) => l());
      }}
    >
      {theme === "dark" ? "Light theme" : "Dark theme"}
    </button>
  );
}
