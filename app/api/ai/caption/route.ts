/**
 * AI Caption Suggestion API
 * POST /api/ai/caption
 * Body: { prompt: string }
 * Returns contextual caption suggestions via OpenAI GPT-4 when OPENAI_API_KEY is set;
 * otherwise returns a clear stub message for testing.
 */

import { NextRequest, NextResponse } from "next/server";

const STUB_MESSAGE =
  "AI caption suggestion is not configured. Set OPENAI_API_KEY in your environment to enable GPT-4 caption generation. You can still write your caption manually.";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const prompt =
      typeof body?.prompt === "string" && body.prompt.trim()
        ? body.prompt.trim()
        : "social media post";

    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { caption: STUB_MESSAGE, stub: true },
        { status: 200 }
      );
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "You are a social media copywriter. Generate a short, engaging caption suitable for Facebook, Instagram, LinkedIn, or Twitter based on the user's prompt. Keep it concise and on-brand. Return only the caption text, no quotes or labels.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        max_tokens: 200,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: `OpenAI API error: ${response.status}`, details: errText },
        { status: 502 }
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const caption =
      data?.choices?.[0]?.message?.content?.trim() || STUB_MESSAGE;

    return NextResponse.json({ caption, stub: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Caption request failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
