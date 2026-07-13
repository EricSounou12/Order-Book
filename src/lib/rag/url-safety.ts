import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const MAX_REDIRECTS = 5;
const FETCH_TIMEOUT_MS = 15000;

/**
 * Blocks SSRF against internal infrastructure: loopback, RFC1918 private
 * ranges, link-local (which covers the 169.254.169.254 cloud metadata
 * endpoint), and other non-globally-routable ranges. IPv4-mapped IPv6
 * addresses are unwrapped so `::ffff:127.0.0.1` can't slip past the IPv4
 * checks.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const v4 = isIP(ip) === 4 ? ip : unwrapMappedIPv4(ip);

  if (v4) {
    const [a, b] = v4.split(".").map(Number);
    if (a === 127) return true; // loopback
    if (a === 10) return true; // RFC1918
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 169 && b === 254) return true; // link-local incl. cloud metadata
    if (a === 0) return true; // "this network"
    if (a >= 224) return true; // multicast + reserved
    return false;
  }

  if (isIP(ip) === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::1") return true; // loopback
    if (lower === "::") return true; // unspecified
    if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) {
      return true; // fe80::/10 link-local
    }
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // fc00::/7 unique local
    return false;
  }

  // Not a recognizable literal IP — treat as unsafe rather than guess.
  return true;
}

function unwrapMappedIPv4(ip: string): string | null {
  const match = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  return match ? match[1] : null;
}

async function assertHostIsSafe(hostname: string): Promise<void> {
  const direct = isIP(hostname);
  const ips = direct
    ? [hostname]
    : (await lookup(hostname, { all: true })).map((entry) => entry.address);

  if (ips.length === 0) {
    throw new Error("Could not resolve host");
  }

  for (const ip of ips) {
    if (isPrivateOrReservedIp(ip)) {
      throw new Error("This URL points to a private or internal address, which isn't allowed");
    }
  }
}

/**
 * Validates that a URL is safe to fetch server-side (public http/https host,
 * not loopback/private/link-local), then fetches it — manually following
 * redirects so each hop is re-validated instead of trusting `fetch`'s
 * built-in redirect handling, which would let a public URL 302 to an
 * internal address after the initial check.
 *
 * Note: this closes the direct-IP and redirect-based SSRF paths, but a
 * hostname-based DNS-rebinding attack (attacker's nameserver returns a safe
 * IP for this lookup, then a private one for the fetch a moment later)
 * isn't fully eliminated without pinning the resolved IP through to the
 * socket connection. Out of scope for now given the threat model here.
 */
export async function safeFetch(rawUrl: string): Promise<Response> {
  let current = new URL(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!ALLOWED_PROTOCOLS.has(current.protocol)) {
      throw new Error(`Unsupported URL scheme: ${current.protocol}`);
    }
    await assertHostIsSafe(current.hostname);

    const res = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new Error("Redirect with no Location header");
      current = new URL(location, current);
      continue;
    }

    return res;
  }

  throw new Error("Too many redirects");
}
