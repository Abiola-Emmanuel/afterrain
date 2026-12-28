// Where to send someone after login. Only paths on our own site are allowed.
export function safeNext(next) {
  const base = "http://site.invalid";
  if (typeof next === "string" && next.startsWith("/")) {
    // Parse as a browser would, so "/\\evil.com" and "/..//evil.com" are caught.
    try {
      const url = new URL(next, base);
      if (url.origin === base && !url.pathname.startsWith("//")) {
        return url.pathname + url.search + url.hash;
      }
    } catch {
      // Not a valid address.
    }
  }
  return "/account";
}
