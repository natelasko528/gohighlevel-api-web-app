/**
 * GoHighLevel API proxy route.
 * Forwards requests to https://services.leadconnectorhq.com/ with Version + Bearer,
 * backoff on 429, and in-memory caching (metrics 5 min, pipelines 2 min).
 *
 * Frontend: GET/POST/PATCH/PUT/DELETE /api/gh/<path>?<query>
 * Token: Authorization header (Bearer <token>) or x-ghl-token header.
 */

import { NextRequest, NextResponse } from "next/server";
import { ghlFetch } from "@/lib/proxy";

function getAccessToken(req: NextRequest): string | null {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    return auth.slice(7).trim();
  }
  return req.headers.get("x-ghl-token")?.trim() ?? null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const token = getAccessToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "Missing Authorization: Bearer <token> or x-ghl-token header" },
      { status: 401 }
    );
  }
  const pathSegments = (await context.params).path;
  const path = pathSegments.join("/");
  const search = req.nextUrl.searchParams.toString();
  const searchParams = search ? Object.fromEntries(req.nextUrl.searchParams) : undefined;

  try {
    const { data, fromCache } = await ghlFetch<unknown>(token, path, {
      method: "GET",
      searchParams,
    });
    return NextResponse.json({ data, fromCache });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Proxy request failed";
    const status = message.includes("429") ? 429 : message.includes("401") ? 401 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const token = getAccessToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "Missing Authorization: Bearer <token> or x-ghl-token header" },
      { status: 401 }
    );
  }
  const pathSegments = (await context.params).path;
  const path = pathSegments.join("/");
  const search = req.nextUrl.searchParams.toString();
  const searchParams = search ? Object.fromEntries(req.nextUrl.searchParams) : undefined;
  let body: string | undefined;
  try {
    body = await req.text();
  } catch {
    body = undefined;
  }

  try {
    const { data, fromCache } = await ghlFetch<unknown>(token, path, {
      method: "POST",
      body: body || undefined,
      searchParams,
    });
    return NextResponse.json({ data, fromCache });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Proxy request failed";
    const status = message.includes("429") ? 429 : message.includes("401") ? 401 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const token = getAccessToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "Missing Authorization: Bearer <token> or x-ghl-token header" },
      { status: 401 }
    );
  }
  const pathSegments = (await context.params).path;
  const path = pathSegments.join("/");
  let body: string | undefined;
  try {
    body = await req.text();
  } catch {
    body = undefined;
  }

  try {
    const { data, fromCache } = await ghlFetch<unknown>(token, path, {
      method: "PATCH",
      body: body || undefined,
    });
    return NextResponse.json({ data, fromCache });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Proxy request failed";
    const status = message.includes("429") ? 429 : message.includes("401") ? 401 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const token = getAccessToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "Missing Authorization: Bearer <token> or x-ghl-token header" },
      { status: 401 }
    );
  }
  const pathSegments = (await context.params).path;
  const path = pathSegments.join("/");
  let body: string | undefined;
  try {
    body = await req.text();
  } catch {
    body = undefined;
  }

  try {
    const { data, fromCache } = await ghlFetch<unknown>(token, path, {
      method: "PUT",
      body: body || undefined,
    });
    return NextResponse.json({ data, fromCache });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Proxy request failed";
    const status = message.includes("429") ? 429 : message.includes("401") ? 401 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const token = getAccessToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "Missing Authorization: Bearer <token> or x-ghl-token header" },
      { status: 401 }
    );
  }
  const pathSegments = (await context.params).path;
  const path = pathSegments.join("/");

  try {
    const { data, fromCache } = await ghlFetch<unknown>(token, path, {
      method: "DELETE",
    });
    return NextResponse.json({ data, fromCache });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Proxy request failed";
    const status = message.includes("429") ? 429 : message.includes("401") ? 401 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
