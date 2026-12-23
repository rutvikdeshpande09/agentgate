"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavLinks() {
  const path = usePathname();
  return [["/", "Try it"], ["/help", "Help"], ["/judges", "For judges"]].map(([href, label]) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
      className="py-1 text-[15px] text-muted underline-offset-8 hover:underline aria-[current=page]:text-text aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-2">{label}</Link>
  ));
}
