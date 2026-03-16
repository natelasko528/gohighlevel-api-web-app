/**
 * Tests for GHL proxy: backoff on 429, cache TTL, and successful forwarding.
 * Run: npx tsx lib/proxy.test.ts (or node --test after compiling)
 */

import { describe, it, before, after } from "node:test";
import assert from "node:assert";

// Dynamic import to get proxy after we mock fetch
const GHL_BASE = "https://services.leadconnectorhq.com/";

describe("ghlFetch proxy", () => {
  let originalFetch: typeof globalThis.fetch;
  let fetchCalls: Array<{ url: string; headers: Headers }>;

  before(() => {
    originalFetch = globalThis.fetch;
    fetchCalls = [];
    globalThis.fetch = async (_input: RequestInfo | URL, _init?: RequestInit) => {
      const url = typeof _input === "string" ? _input : _input instanceof URL ? _input.toString() : (_input as Request).url;
      const headers = new Headers(_init?.headers);
      fetchCalls.push({ url, headers });
      // Simulate 429 on first two calls, then 200
      const is429 = fetchCalls.length <= 2 && url.includes(GHL_BASE);
      if (is429) {
        return new Response(JSON.stringify({ error: "rate_limit" }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        }) as Response;
      }
      return new Response(JSON.stringify({ success: true, id: "123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }) as Response;
    };
  });

  after(() => {
    globalThis.fetch = originalFetch;
  });

  it("attaches Version and Bearer headers and retries on 429 then returns data", async () => {
    const { ghlFetch } = await import("./proxy.ts");
    const result = await ghlFetch("test-token", "contacts/", { method: "GET" });
    assert.strictEqual(result.fromCache, false);
    assert.deepStrictEqual(result.data, { success: true, id: "123" });
    assert.ok(fetchCalls.length >= 2, "should have retried after 429");
    const lastCall = fetchCalls[fetchCalls.length - 1];
    assert.strictEqual(lastCall.headers.get("Authorization"), "Bearer test-token");
    assert.strictEqual(lastCall.headers.get("Version"), "2021-07-28");
  });
});

describe("ghlFetch cache", () => {
  let originalFetch: typeof globalThis.fetch;
  let fetchCount: number;

  before(() => {
    originalFetch = globalThis.fetch;
    fetchCount = 0;
    globalThis.fetch = async () => {
      fetchCount++;
      return new Response(
        JSON.stringify({ pipelines: [], fetchedAt: Date.now() }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      ) as Response;
    };
  });

  after(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns cached data within TTL for pipelines path", async () => {
    const { ghlFetch } = await import("./proxy.ts");
    const first = await ghlFetch("token", "opportunities/pipelines", { method: "GET" });
    assert.strictEqual(first.fromCache, false);
    assert.strictEqual(fetchCount, 1);
    const second = await ghlFetch("token", "opportunities/pipelines", { method: "GET" });
    assert.strictEqual(second.fromCache, true, "second call should be from cache");
    assert.strictEqual(fetchCount, 1, "no second network call");
  });
});

describe("ghlFetch valid request", () => {
  let originalFetch: typeof globalThis.fetch;

  before(() => {
    originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ contacts: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }) as Response;
  });

  after(() => {
    globalThis.fetch = originalFetch;
  });

  it("forwards valid GET and returns response data", async () => {
    const { ghlFetch } = await import("./proxy.ts");
    const result = await ghlFetch("valid-token", "contacts/");
    assert.strictEqual(result.fromCache, false);
    assert.deepStrictEqual(result.data, { contacts: [] });
  });
});
