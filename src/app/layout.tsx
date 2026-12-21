import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import ThemeToggle from "@/components/ThemeToggle";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Instrument_Serif({ variable: "--font-display", subsets: ["latin"], weight: "400" });

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://agentgate-liard.vercel.app";
const title = "AgentGate: an optocoupler for AI agents";
const description = "A gateway between an AI agent and its tools that stops hidden prompt-injection attacks. Watch an attack succeed, then watch it get blocked.";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: title, template: "%s · AgentGate" },
  description,
  openGraph: { type: "website", siteName: "AgentGate", title, description, url: "/" },
  twitter: { card: "summary_large_image", title, description },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F4F7FB" }, { media: "(prefers-color-scheme: dark)", color: "#0B1017" }] };

// Applies the saved theme before first paint so there is no flash.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${display.variable} antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="flex min-h-svh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-10 focus:rounded focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
        <header className="border-b border-border">
          <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-7 gap-y-2 px-5 py-3.5">
            <Link href="/" className="font-mono text-base font-bold tracking-tight">AgentGate</Link>
            <Link href="/" className="text-[15px] hover:underline">Try it</Link>
            <Link href="/help" className="text-[15px] hover:underline">Help</Link>
            <Link href="/judges" className="text-[15px] hover:underline">For judges</Link>
            <div className="ml-auto"><ThemeToggle /></div>
          </nav>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">{children}</main>
        <footer className="border-t border-border">
          <p className="mx-auto max-w-6xl px-5 py-5 text-[15px] text-muted">Defensive research. All data is fake and in memory; tools are mocks. The attack suite is ours.</p>
        </footer>
      </body>
    </html>
  );
}
