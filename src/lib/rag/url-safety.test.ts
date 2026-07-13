import { describe, expect, it } from "vitest";

import { isPrivateOrReservedIp, safeFetch } from "@/lib/rag/url-safety";

describe("isPrivateOrReservedIp", () => {
  it("flags loopback addresses", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("127.255.255.255")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
  });

  it("flags the cloud metadata / link-local range", () => {
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
  });

  it("flags RFC1918 private ranges", () => {
    expect(isPrivateOrReservedIp("10.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("172.31.255.255")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.1")).toBe(true);
  });

  it("does not flag adjacent public ranges", () => {
    expect(isPrivateOrReservedIp("172.15.255.255")).toBe(false);
    expect(isPrivateOrReservedIp("172.32.0.0")).toBe(false);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrReservedIp("1.1.1.1")).toBe(false);
  });

  it("unwraps IPv4-mapped IPv6 addresses before checking", () => {
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:8.8.8.8")).toBe(false);
  });

  it("flags IPv6 unique-local and link-local ranges", () => {
    expect(isPrivateOrReservedIp("fc00::1")).toBe(true);
    expect(isPrivateOrReservedIp("fd12:3456::1")).toBe(true);
    expect(isPrivateOrReservedIp("fe80::1")).toBe(true);
  });

  it("treats unparseable input as unsafe rather than guessing", () => {
    expect(isPrivateOrReservedIp("not-an-ip")).toBe(true);
  });
});

describe("safeFetch", () => {
  it("rejects non-http(s) schemes before making any request", async () => {
    await expect(safeFetch("file:///etc/passwd")).rejects.toThrow(/scheme/i);
    await expect(safeFetch("ftp://example.com/x")).rejects.toThrow(/scheme/i);
  });

  it("rejects direct requests to loopback / private IP literals", async () => {
    await expect(safeFetch("http://127.0.0.1/")).rejects.toThrow(/private|internal/i);
    await expect(safeFetch("http://169.254.169.254/latest/meta-data/")).rejects.toThrow(
      /private|internal/i,
    );
    await expect(safeFetch("http://192.168.1.1/")).rejects.toThrow(/private|internal/i);
  });

  it("rejects hostnames that resolve to loopback", async () => {
    await expect(safeFetch("http://localhost/")).rejects.toThrow(/private|internal/i);
  });
});
