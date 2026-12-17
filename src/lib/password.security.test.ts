import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing security", () => {
  it("verifies a correctly hashed password", async () => {
    const encoded = await hashPassword("A-long-password-123!");
    await expect(verifyPassword("A-long-password-123!", encoded)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", encoded)).resolves.toBe(false);
  });

  it("rejects malformed or unsupported encoded hashes without throwing", async () => {
    for (const encoded of [
      "",
      "bcrypt:invalid",
      "scrypt::",
      "scrypt:short:abcd",
      "scrypt:" + "a".repeat(32) + ":" + "z".repeat(128),
      "scrypt:" + "a".repeat(32) + ":" + "a".repeat(128) + ":extra"
    ]) {
      await expect(verifyPassword("candidate-password", encoded)).resolves.toBe(false);
    }
  });

  it("rejects oversized password input before invoking scrypt", async () => {
    await expect(verifyPassword("x".repeat(129), "scrypt:" + "a".repeat(32) + ":" + "a".repeat(128))
    ).resolves.toBe(false);
  });

  it("rejects invalid password lengths when creating hashes", async () => {
    await expect(hashPassword("short")).rejects.toThrow(/12 and 128/);
    await expect(hashPassword("x".repeat(129))).rejects.toThrow(/12 and 128/);
  });
});
