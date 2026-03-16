/**
 * AI Workflow Optimization API
 * POST /api/ai/workflow-optimize
 * Body: { workflowId?: string; workflowName?: string; steps?: Array<{ type?: string; name?: string }> }
 * Analyzes workflow steps and returns optimization suggestions via OpenAI when OPENAI_API_KEY is set;
 * otherwise returns a stub message.
 */

import { NextRequest, NextResponse } from "next/server";

const STUB_MESSAGE =
  "Workflow optimization is not configured. Set OPENAI_API_KEY in your environment to enable AI-powered optimization suggestions. You can still manage your workflows manually.";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const workflowId = typeof body?.workflowId === "string" ? body.workflowId : "";
    const workflowName =
      typeof body?.workflowName === "string" ? body.workflowName : "this workflow";
    const steps = Array.isArray(body?.steps) ? body.steps : [];

    const stepsDescription =
      steps.length > 0
        ? steps
            .map(
              (s: { type?: string; name?: string }, i: number) =>
                `Step ${i + 1}: ${s?.type ?? "action"} - ${s?.name ?? "Unnamed"}`
            )
            .join("\n")
        : "No step details provided.";

    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { suggestions: [STUB_MESSAGE], stub: true },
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
              "You are an automation and workflow optimization expert. Analyze the workflow steps and suggest 1-3 concise, actionable improvements (e.g., reduce drop-off, add delays, simplify conditions, or combine steps). Return a JSON array of strings, each string one suggestion. Only return the JSON array, no other text.",
          },
          {
            role: "user",
            content: `Workflow: ${workflowName}${workflowId ? ` (ID: ${workflowId})` : ""}\n\nSteps:\n${stepsDescription}`,
          },
        ],
        max_tokens: 400,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        {
          error: `OpenAI API error: ${response.status}`,
          details: errText,
          suggestions: [STUB_MESSAGE],
        },
        { status: 502 }
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw =
      data?.choices?.[0]?.message?.content?.trim() || "[]";
    let suggestions: string[] = [];
    try {
      const parsed = JSON.parse(raw);
      suggestions = Array.isArray(parsed)
        ? parsed.filter((s: unknown) => typeof s === "string").slice(0, 5)
        : [raw];
    } catch {
      suggestions = [raw || STUB_MESSAGE];
    }

    return NextResponse.json({ suggestions, stub: false });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Workflow optimization request failed";
    return NextResponse.json(
      { error: message, suggestions: [STUB_MESSAGE] },
      { status: 500 }
    );
  }
}
