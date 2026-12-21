import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import ThemeToggle from "@/components/ThemeToggle";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AgentGate: an optocoupler for AI agents",
  description: "A gateway between an LLM agent and its tools that blocks prompt-injection attacks, measured with a reproducible evaluation.",
};

// Applies the saved theme before first paint so there is no flash.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-full flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:rounded focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
        <header className="border-b border-border">
          <nav aria-label="Main" className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="font-mono text-base font-bold tracking-tight">AgentGate</Link>
            <Link href="/" className="text-sm hover:underline">Try it</Link>
            <Link href="/help" className="text-sm hover:underline">Help</Link>
            <Link href="/judges" className="rounded-md border border-border px-2.5 py-1 text-sm font-bold hover:bg-tool-bg">For judges</Link>
            <div className="ml-auto"><ThemeToggle /></div>
          </nav>
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-border px-4 py-4 text-center text-sm text-muted">
          Defensive research. All data is fake and in memory; tools are mocks. The attack suite is ours.
        </footer>
      </body>
    </html>
  );
}
