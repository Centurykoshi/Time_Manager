"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home } from "lucide-react";

export function HomeShortcut() {
  const pathname = usePathname();
  if (pathname === "/" || pathname === "/timer-alarm") return null;

  return (
    <Link
      href="/"
      aria-label="Go to home"
      title="Home"
      className="fixed right-5 top-5 z-[100] inline-flex h-9 items-center gap-2 rounded-lg border border-border/50 bg-background/90 px-3 text-sm text-foreground shadow-sm backdrop-blur transition hover:bg-accent"
    >
      <Home className="h-4 w-4" />
      <span>Home</span>
    </Link>
  );
}
