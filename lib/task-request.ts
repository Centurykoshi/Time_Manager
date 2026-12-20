import { NextResponse } from "next/server";

// An old tab can finish an offline replay after someone else signs in. Never
// send the original user's task to the newly authenticated user's account.
export function taskAccountChanged(request: Request, owner: string) {
  const expected = request.headers.get("x-task-owner");
  return expected && expected !== owner
    ? NextResponse.json({ error: "Account changed." }, { status: 403 }) : null;
}

export function taskRequestFailure(error: unknown) {
  const unauthorized = error instanceof Error && error.message === "Unauthorized";
  return NextResponse.json(
    { error: unauthorized ? "Unauthorized" : "Task synchronization failed." },
    { status: unauthorized ? 401 : 500 }
  );
}
