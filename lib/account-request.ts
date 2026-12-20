import { NextResponse } from "next/server";
import { expectedOwnerHeader, ownerChangedHeader } from "./account-bound-fetch";

export function accountChanged(request: Request, owner: string) {
  const expected = request.headers.get(expectedOwnerHeader);
  // Older callers may omit the header, but authentication is still required.
  return expected !== null && expected !== owner
    ? NextResponse.json({ error: "Account changed." }, {
      status: 403, headers: { [ownerChangedHeader]: "1" },
    })
    : null;
}
