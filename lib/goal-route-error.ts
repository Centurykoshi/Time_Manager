import { NextResponse } from "next/server";

export function goalRouteError(error: unknown) {
  if (error instanceof Error && error.message === "Unauthorized") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ error: "Unable to load or save goal data." }, { status: 500 });
}
