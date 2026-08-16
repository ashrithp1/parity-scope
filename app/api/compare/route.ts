import { NextRequest, NextResponse } from "next/server";
import type { CompareRequestBody, CompareResponse, Finding } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

// Any OpenRouter vision-capable model works here. As of Aug 2026, solid free options include
// "google/gemma-4-31b-it:free" and "google/gemma-4-26b-a4b-it:free".
// We try several in order — OpenRouter automatically falls back to the next
// one if the first is rate-limited or unavailable. Override the whole list
// via the OPENROUTER_MODEL env var (comma-separated) without touching code.
const DEFAULT_MODELS = [
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free"
];

const SYSTEM_PROMPT = `You are a senior QA analyst performing Legacy UI vs New UI parity regression testing,
in the style of a rigorous manual QA engineer comparing two application screenshots pixel-by-pixel.

You will be given two screenshots:
1. "Legacy UI" - the baseline / source of truth
2. "New UI" - the candidate build being validated for parity

Compare them carefully across these categories only:
- "Data Value Parity": numbers, labels, totals, dates, or any data value that differs between the two
- "Icon / Layout": icon set changes, missing icons, spacing/position/alignment differences, chip vs dropdown display differences
- "Chart Difference": chart type, axis, legend, color, or data representation differences
- "Casing / Text": capitalization, wording, or terminology inconsistencies
- "Filter Sync": cases where a filter, selector, or global control does not appear to sync/reflect across a panel or tile
- "Other": anything else material to parity that doesn't fit the above

Only report genuine, visually-supportable differences. Do not invent details you cannot see. If the two
screenshots are effectively at parity, return very few or zero findings and say so plainly in the summary.

Respond with ONLY a raw JSON object (no markdown fences, no preamble) matching exactly this shape:

{
  "summary": "1-3 sentence overall parity assessment",
  "matchScore": 0-100 integer estimating overall visual/data parity,
  "findings": [
    {
      "category": "Data Value Parity" | "Icon / Layout" | "Chart Difference" | "Casing / Text" | "Filter Sync" | "Other",
      "severity": "Critical" | "High" | "Medium" | "Low",
      "title": "short bug-style title, e.g. 'Executive Dashboard - Global filter not syncing to tile display in Legacy UI'",
      "legacyBehavior": "what the Legacy UI shows",
      "newUiBehavior": "what the New UI shows",
      "description": "2-4 sentence description of the discrepancy and why it matters for parity"
    }
  ]
}`;

function buildJiraMarkdown(finding: Omit<Finding, "id" | "jiraMarkdown">): string {
  return `h3. ${finding.title}

*Category:* ${finding.category}
*Severity:* ${finding.severity}

*Steps to Reproduce:*
# Open the relevant screen in both Legacy UI and New UI
# Compare the affected area described below

*Legacy UI Behavior (Expected):*
${finding.legacyBehavior}

*New UI Behavior (Actual):*
${finding.newUiBehavior}

*Description:*
${finding.description}

*Environment:* Legacy UI vs New UI parity regression
`;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Server is missing OPENROUTER_API_KEY. Add it in your Vercel project settings." },
        { status: 500 }
      );
    }

    const body: CompareRequestBody = await req.json();
    const { legacyImage, newImage, context } = body;

    if (!legacyImage || !newImage) {
      return NextResponse.json(
        { error: "Both legacyImage and newImage are required." },
        { status: 400 }
      );
    }

    const models = process.env.OPENROUTER_MODEL
      ? process.env.OPENROUTER_MODEL.split(",").map((m) => m.trim())
      : DEFAULT_MODELS;

    const userContent: any[] = [
      {
        type: "text",
        text: context
          ? `Additional context from the QA tester about what is being tested: ${context}`
          : "No additional context was provided."
      },
      { type: "text", text: "Legacy UI screenshot:" },
      { type: "image_url", image_url: { url: legacyImage } },
      { type: "text", text: "New UI screenshot:" },
      { type: "image_url", image_url: { url: newImage } }
    ];

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://parity-scope.vercel.app",
        "X-Title": "Parity Scope"
      },
      body: JSON.stringify({
        model: models[0],
        models,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent }
        ],
        max_tokens: 4096
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: `OpenRouter API error (${response.status}): ${errText}` },
        { status: 502 }
      );
    }

    const data = await response.json();
    const raw: string = data.choices?.[0]?.message?.content ?? "{}";
    const cleaned = raw.replace(/^```json\s*|```$/g, "").trim();

    let parsed: { summary: string; matchScore: number; findings: any[] };
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json(
        { error: "Could not parse the model's response as JSON.", raw: cleaned },
        { status: 502 }
      );
    }

    const findings: Finding[] = (parsed.findings || []).map((f: any, idx: number) => {
      const base = {
        category: f.category,
        severity: f.severity,
        title: f.title,
        legacyBehavior: f.legacyBehavior,
        newUiBehavior: f.newUiBehavior,
        description: f.description
      };
      return {
        id: `PARITY-${String(idx + 1).padStart(3, "0")}`,
        ...base,
        jiraMarkdown: buildJiraMarkdown(base)
      };
    });

    const result: CompareResponse = {
      summary: parsed.summary ?? "",
      matchScore: typeof parsed.matchScore === "number" ? parsed.matchScore : 0,
      findings
    };

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "Unexpected server error." },
      { status: 500 }
    );
  }
}