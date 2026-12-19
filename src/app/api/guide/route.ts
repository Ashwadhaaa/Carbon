import { NextRequest, NextResponse } from "next/server";
import {
  buildLocalGroundedGuide,
  type GuideInputPayload,
  type OnboardingGuideData,
} from "@/lib/onboarding";

function buildPrompt(input: GuideInputPayload): string {
  const sampleFiles = input.filePaths.slice(0, 120).join("\n");
  const sampleEdges = input.importEdges
    .slice(0, 40)
    .map((e) => `${e.source} -> ${e.target}`)
    .join("\n");
  const sampleCoChange = input.coChangePairs
    .slice(0, 15)
    .map(
      (p) =>
        `${p.fileA} <-> ${p.fileB} (co-changes: ${p.coChanges}, coupling: ${p.coupling})`,
    )
    .join("\n");

  return [
    "You are writing a plain-English onboarding guide for a new contributor.",
    "STRICT GROUNDING RULES:",
    "- Use ONLY the repository data provided below.",
    "- Every claim MUST cite exact file paths from the list.",
    '- If something cannot be grounded in the provided data, explicitly write "not determined".',
    "- Return strict JSON with shape: { sections: [{ title, body, citations: string[] }] } with these 5 titles:",
    '  1. "What the project does"',
    '  2. "Folder-by-folder tour"',
    '  3. "How data flows for the main use case"',
    '  4. "Where to change X"',
    '  5. "First good issues to try"',
    "",
    `Repo: ${input.repoFullName}`,
    `Branch: ${input.defaultBranch}`,
    `Language: ${input.language ?? "unknown"}`,
    `Description: ${input.description ?? "none"}`,
    "",
    "Files:",
    sampleFiles || "(none)",
    "",
    "Parsed imports:",
    sampleEdges || "(none)",
    "",
    "Co-change pairs (correlation, not proof):",
    sampleCoChange || "(none)",
    input.readmeSnippet ? `\nREADME excerpt:\n${input.readmeSnippet.slice(0, 2500)}` : "",
  ].join("\n");
}

export async function POST(request: NextRequest) {
  let payload: GuideInputPayload;
  try {
    payload = (await request.json()) as GuideInputPayload;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body for onboarding guide generation." },
      { status: 400 },
    );
  }

  if (!payload.repoFullName || !Array.isArray(payload.filePaths)) {
    return NextResponse.json(
      { error: "Missing required repository payload fields." },
      { status: 400 },
    );
  }

  const apiKey = process.env.LLM_API_KEY?.trim();
  const model = process.env.LLM_MODEL?.trim() || "gemini-2.0-flash";
  const baseUrl =
    process.env.LLM_BASE_URL?.trim() ||
    "https://generativelanguage.googleapis.com/v1beta";

  if (!apiKey) {
    return NextResponse.json({
      guide: buildLocalGroundedGuide(payload),
    });
  }

  try {
    // Default support: Gemini generateContent API (multimodal-capable)
    const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildPrompt(payload) }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const fallback = buildLocalGroundedGuide(payload);
      fallback.note = `Configured LLM request returned HTTP ${res.status}; showing deterministic grounded summary from fetched files instead.`;
      return NextResponse.json({ guide: fallback });
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = JSON.parse(rawText) as {
      sections?: Array<{ title: string; body: string; citations?: string[] }>;
    };

    const allowedPaths = new Set(payload.filePaths);
    const sections = (parsed.sections ?? []).map((s) => ({
      title: String(s.title ?? "Section"),
      body: String(s.body ?? "not determined"),
      citations: Array.isArray(s.citations)
        ? s.citations.filter((c) => allowedPaths.has(c))
        : [],
    }));

    if (sections.length === 0) {
      return NextResponse.json({ guide: buildLocalGroundedGuide(payload) });
    }

    const guide: OnboardingGuideData = {
      mode: "llm",
      modelLabel: model,
      generatedAt: new Date().toISOString(),
      note: "Generated from fetched repository data only. Citations are filtered against the fetched file list.",
      sections,
    };

    return NextResponse.json({ guide });
  } catch {
    const fallback = buildLocalGroundedGuide(payload);
    fallback.note =
      "LLM call failed or returned unparseable output; showing deterministic grounded summary from fetched files instead.";
    return NextResponse.json({ guide: fallback });
  }
}
