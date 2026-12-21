import { describe, expect, it } from "vitest";

import type { ResolvedDomainCredential } from "../types/domainCredentials";
import {
  credentialHeadersForUrl,
  credentialsForUrl,
  isHostOnDomain,
} from "./domainCredentials";

const creds: ResolvedDomainCredential[] = [
  { domain: "tiktok.com", type: "cookie", name: "sessionid", value: "abc" },
  { domain: "tiktok.com", type: "cookie", name: "tt", value: "1" },
  { domain: "tiktok.com", type: "header", name: "X-Token", value: "t" },
  { domain: "example.org", type: "cookie", name: "other", value: "no" },
];

describe("isHostOnDomain", () => {
  it("matches the domain and its subdomains only", () => {
    expect(isHostOnDomain("tiktok.com", "tiktok.com")).toBe(true);
    expect(isHostOnDomain("www.tiktok.com", "tiktok.com")).toBe(true);
    expect(isHostOnDomain("WWW.TikTok.com", "tiktok.com")).toBe(true);
    expect(isHostOnDomain("nottiktok.com", "tiktok.com")).toBe(false);
    expect(isHostOnDomain("tiktok.com.evil.io", "tiktok.com")).toBe(false);
  });
});

describe("credentialsForUrl", () => {
  it("returns only the credentials for the URL's domain", () => {
    expect(
      credentialsForUrl(creds, "https://vm.tiktok.com/abc").map((c) => c.name),
    ).toEqual(["sessionid", "tt", "X-Token"]);
  });

  it("returns nothing for other hosts, bad URLs and no credentials", () => {
    expect(credentialsForUrl(creds, "https://nottiktok.com/")).toEqual([]);
    expect(credentialsForUrl(creds, "not a url")).toEqual([]);
    expect(credentialsForUrl(undefined, "https://tiktok.com/")).toEqual([]);
  });
});

describe("credentialHeadersForUrl", () => {
  it("joins the cookies into one Cookie header next to the headers", () => {
    expect(
      credentialHeadersForUrl(creds, "https://www.tiktok.com/@a/video/1"),
    ).toEqual({ "X-Token": "t", Cookie: "sessionid=abc; tt=1" });
  });

  it("is empty when nothing matches", () => {
    expect(credentialHeadersForUrl(creds, "https://github.com/")).toEqual({});
  });
});
