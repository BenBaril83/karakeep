import type { ResolvedDomainCredential } from "../types/domainCredentials";

/** "www.tiktok.com" is on "tiktok.com", "nottiktok.com" is not. */
export function isHostOnDomain(hostname: string, domain: string): boolean {
  const host = hostname.toLowerCase();
  return host === domain || host.endsWith(`.${domain}`);
}

export function credentialsForUrl(
  credentials: ResolvedDomainCredential[] | undefined,
  url: string,
): ResolvedDomainCredential[] {
  if (!credentials || credentials.length === 0) {
    return [];
  }
  let hostname: string;
  try {
    hostname = new URL(url).hostname;
  } catch {
    return [];
  }
  return credentials.filter((c) => isHostOnDomain(hostname, c.domain));
}

/**
 * The headers to send to `url`: the matching headers, plus one `Cookie` header
 * made from the matching cookies.
 */
export function credentialHeadersForUrl(
  credentials: ResolvedDomainCredential[] | undefined,
  url: string,
): Record<string, string> {
  const matching = credentialsForUrl(credentials, url);
  const headers: Record<string, string> = {};
  for (const c of matching) {
    if (c.type === "header") {
      headers[c.name] = c.value;
    }
  }
  const cookies = matching.filter((c) => c.type === "cookie");
  if (cookies.length > 0) {
    headers["Cookie"] = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  }
  return headers;
}
