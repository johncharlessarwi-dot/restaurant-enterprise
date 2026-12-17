import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("repository security configuration", () => {
  it("ignores local environment files, private keys and credentials", () => {
    const ignore = readFileSync(".gitignore", "utf8");
    for (const entry of [".env.*", "!.env.example", "*.pem", "*.key", "/secrets/", "/credentials/"]) {
      expect(ignore).toContain(entry);
    }
  });

  it("pins CI actions and runs secret scanning", () => {
    const workflow = readFileSync(".github/workflows/security.yml", "utf8");
    expect(workflow).toMatch(/gitleaks\/gitleaks-action@[a-f0-9]{40}/);
    expect(workflow).toMatch(/actions\/checkout@[a-f0-9]{40}/);
    expect(workflow).toMatch(/actions\/setup-node@[a-f0-9]{40}/);
  });

  it("sets restrictive browser security headers", () => {
    const config = readFileSync("next.config.ts", "utf8");
    for (const directive of [
      "default-src 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "Strict-Transport-Security",
      "Cross-Origin-Resource-Policy"
    ]) {
      expect(config).toContain(directive);
    }
  });
});
