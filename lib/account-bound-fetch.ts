// The expected account is a consistency check, not an authentication credential.
export const expectedOwnerHeader = "x-focusflow-owner";
export const ownerChangedHeader = "x-focusflow-owner-changed";
export const recheckDashboardIdentity = "dashboard:identity-changed";

export type AccountFetch = (path: string, init?: RequestInit) => Promise<Response>;

export function createAccountFetch(
  owner: string | null | undefined,
  onIdentityMismatch: () => void,
  send: AccountFetch = (path, init) => fetch(path, init),
): AccountFetch {
  let invalid = false;
  return async (path, options) => {
    if (!owner || invalid) throw new Error("Your sign-in needs to be verified.");
    const headers = new Headers(options?.headers);
    headers.set(expectedOwnerHeader, owner);
    const response = await send(path, { ...options, headers, cache: "no-store" });
    if (!invalid && (response.status === 401 || response.headers.get(ownerChangedHeader) === "1")) {
      invalid = true;
      onIdentityMismatch();
    }
    // A parallel request may already have discovered the switch.
    if (invalid) throw new Error("Your sign-in changed. Please try again.");
    return response;
  };
}
