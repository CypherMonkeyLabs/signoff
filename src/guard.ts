/**
 * v1 runs only against the bundled fixture. Two layers enforce that:
 *  1. The CLI refuses any --url / --base-url option (assertNoTargetOverride).
 *  2. The browser aborts every request whose origin is not the fixture (isAllowedRequest).
 */
export class RefusedTargetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RefusedTargetError";
  }
}

export const TARGET_FLAGS: readonly string[] = ["url", "base-url", "baseurl", "target", "host"];

export function assertNoTargetOverride(flags: Record<string, string | boolean>): void {
  for (const f of TARGET_FLAGS) {
    if (f in flags) {
      throw new RefusedTargetError(
        `Refused: --${f} is not allowed. SignOff v1 only runs against its bundled fixture app, never an arbitrary URL.`,
      );
    }
  }
}

export function isAllowedRequest(requestUrl: string, fixtureOrigin: string): boolean {
  if (requestUrl.startsWith("data:") || requestUrl === "about:blank") return true;
  try {
    return new URL(requestUrl).origin === fixtureOrigin;
  } catch {
    return false;
  }
}
