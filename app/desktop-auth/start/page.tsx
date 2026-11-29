"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";

function DesktopAuthStartContent() {
  const params = useSearchParams();
  const started = useRef(false);
  const [message, setMessage] = useState("Connecting to Google…");

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const returnTo = params.get("returnTo") || "/";
    const safeReturnTo = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/";
    const callbackURL = new URL("/desktop-auth", window.location.origin);
    callbackURL.searchParams.set("returnTo", safeReturnTo);

    const startSignIn = async () => {
      try {
        const result = await authClient.signIn.social({
          provider: "google",
          callbackURL: callbackURL.toString(),
        });
        if (result.error) throw new Error(result.error.message || "Could not start Google sign-in.");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Could not start Google sign-in.");
      }
    };

    void startSignIn();
  }, [params]);

  return (
    <main className="min-h-screen flex items-center justify-center p-6 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
    </main>
  );
}

export default function DesktopAuthStartPage() {
  return <Suspense fallback={<main className="min-h-screen" />}><DesktopAuthStartContent /></Suspense>;
}
