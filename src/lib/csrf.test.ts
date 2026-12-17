import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { isSameOriginMutation } from "./csrf";

function makeRequest(origin?: string, fetchSite?: string) {
  const headers = new Headers();
  if (origin !== undefined) headers.set("origin", origin);
  if (fetchSite !== undefined) headers.set("sec-fetch-site", fetchSite);
  return new NextRequest("https://rms.example.test/api/orders", { method: "POST", headers });
}

describe("same-origin mutation guard", () => {
  it("accepts a same-origin browser mutation", () => {
    expect(isSameOriginMutation(makeRequest("https://rms.example.test", "same-origin"))).toBe(true);
  });

  it("rejects cross-origin requests", () => {
    expect(isSameOriginMutation(makeRequest("https://attacker.example", "cross-site"))).toBe(false);
  });

  it("rejects missing, malformed and opaque origins", () => {
    expect(isSameOriginMutation(makeRequest())).toBe(false);
    expect(isSameOriginMutation(makeRequest("not a URL"))).toBe(false);
    expect(isSameOriginMutation(makeRequest("null"))).toBe(false);
  });

  it("rejects same-origin headers paired with cross-site fetch metadata", () => {
    expect(isSameOriginMutation(makeRequest("https://rms.example.test", "cross-site"))).toBe(false);
  });
});
