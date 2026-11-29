"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";

function DesktopAuthContent() {
  const params = useSearchParams();
  const router = useRouter();
  const started = useRef(false);
  const [message, setMessage] = useState("Connecting FocusFlow…");
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  const isComplete = params.has("token");

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const returnTo = params.get("returnTo") || "/";
    const safeReturnTo = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/";

    const finish = async () => {
      try {
        if (isComplete) {
          const result = await authClient.oneTimeToken.verify({ token: params.get("token")! });
          if (result.error) throw new Error(result.error.message || "The sign-in link expired.");
          setMessage("Signed in. Opening FocusFlow…");
          router.replace(safeReturnTo);
          return;
        }

        const result = await authClient.oneTimeToken.generate();
        if (result.error || !result.data?.token) {
          throw new Error(result.error?.message || "Could not finish signing in.");
        }
        const link = new URL("focusflow://auth");
        link.searchParams.set("token", result.data.token);
        link.searchParams.set("returnTo", safeReturnTo);
        setMessage("Sign-in complete. Returning to the FocusFlow app…");
        setHandoffUrl(link.toString());
        window.location.assign(link.toString());
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Could not finish signing in.");
      }
    };

    void finish();
  }, [isComplete, params, router]);

  return (
    <main className="min-h-screen flex items-center justify-center p-6 text-center">
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">{message}</p>
        {handoffUrl && (
          <a
            href={handoffUrl}
            className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Open FocusFlow
          </a>
        )}
      </div>
    </main>
  );
}

export default function DesktopAuthPage() {
  return <Suspense fallback={<main className="min-h-screen" />}><DesktopAuthContent /></Suspense>;
}
