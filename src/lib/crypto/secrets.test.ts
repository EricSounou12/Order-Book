import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

import { decryptSecret, encryptSecret, lastFour } from "@/lib/crypto/secrets";

beforeAll(() => {
  process.env.API_KEY_ENCRYPTION_SECRET = randomBytes(32).toString("base64");
});

describe("encryptSecret / decryptSecret", () => {
  it("round-trips a plaintext secret", () => {
    const plaintext = "sk-super-secret-api-key-1234567890";
    const encrypted = encryptSecret(plaintext);

    expect(encrypted.ciphertext).not.toContain(plaintext);
    expect(decryptSecret(encrypted)).toBe(plaintext);
  });

  it("produces different ciphertext for the same plaintext each time (random IV)", () => {
    const a = encryptSecret("same-secret");
    const b = encryptSecret("same-secret");
    expect(a.ciphertext).not.toBe(b.ciphertext);
    expect(a.iv).not.toBe(b.iv);
  });

  it("fails to decrypt if the auth tag has been tampered with", () => {
    const encrypted = encryptSecret("tamper-test");
    const tampered = { ...encrypted, authTag: encryptSecret("other").authTag };
    expect(() => decryptSecret(tampered)).toThrow();
  });
});

describe("lastFour", () => {
  it("returns the last four characters of a secret", () => {
    expect(lastFour("sk-abcd1234")).toBe("1234");
  });
});
