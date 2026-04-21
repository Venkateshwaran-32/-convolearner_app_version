const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

function safeTrim(value, maxLength) {
  if (!value) return "";
  return value.length > maxLength ? `${value.slice(0, maxLength).trim()}...` : value;
}

function buildPrompt({ subjectName, question, excerpts, recentMessages }) {
  const recentConversation = recentMessages
    .map((message) => `${message.role.toUpperCase()}: ${message.text}`)
    .join("\n");

  const sourceMaterial = excerpts
    .map((excerpt, index) => `Source ${index + 1} (${excerpt.source}):\n${excerpt.text}`)
    .join("\n\n");

  return `
You are ConvoLearner, a concise academic voice tutor.

Rules:
- Answer using only the supplied study material.
- If the material is insufficient, say that clearly.
- Explain in simple student-friendly language.
- Optimize for readability and listening.
- Start with a short direct explanation.
- Then include a "Key points:" section with 2 to 4 short bullet points.
- Mention the source material lightly only when it helps the student.
- Avoid making up facts not present in the excerpts.
- Return valid JSON only.

Subject: ${subjectName}
Question: ${question}

Recent conversation:
${recentConversation || "No prior conversation."}

Study material excerpts:
${sourceMaterial}

Return JSON with this exact shape:
{
  "answer": "string",
  "summary": ["short bullet 1", "short bullet 2", "short bullet 3"]
}
`.trim();
}

function parseModelJson(text) {
  const trimmed = text.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "");

  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("The model did not return JSON.");
    }

    return JSON.parse(match[0]);
  }
}

function parseSummaryFromText(text) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const bulletLines = lines
    .filter((line) => /^[-*•]\s+/.test(line))
    .map((line) => line.replace(/^[-*•]\s+/, "").trim())
    .filter(Boolean);

  if (bulletLines.length > 0) {
    return bulletLines.slice(0, 5);
  }

  const keyPointsIndex = lines.findIndex((line) => /^key points:?$/i.test(line) || /^key points:/i.test(line));
  if (keyPointsIndex >= 0) {
    return lines
      .slice(keyPointsIndex + 1)
      .map((line) => line.replace(/^[-*•]\s+/, "").trim())
      .filter(Boolean)
      .slice(0, 5);
  }

  return [];
}

function fallbackAnswerFromText(text) {
  const cleaned = text.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "");
  return {
    answer: cleaned,
    summary: parseSummaryFromText(cleaned),
  };
}

export async function POST(request) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return Response.json({ error: "Missing GEMINI_API_KEY in .env.local." }, { status: 500 });
  }

  const body = await request.json();
  const subjectName = safeTrim(body.subjectName, 120);
  const question = safeTrim(body.question, 800);
  const excerpts = Array.isArray(body.excerpts) ? body.excerpts.slice(0, 8) : [];
  const recentMessages = Array.isArray(body.recentMessages) ? body.recentMessages.slice(-6) : [];
  const citations = Array.isArray(body.citations) ? body.citations.slice(0, 8) : [];

  if (!question) {
    return Response.json({ error: "Missing question." }, { status: 400 });
  }

  if (excerpts.length === 0) {
    return Response.json({ error: "No study material was provided." }, { status: 400 });
  }

  const prompt = buildPrompt({
    subjectName: subjectName || "General subject",
    question,
    excerpts: excerpts.map((excerpt) => ({
      source: safeTrim(excerpt.source, 200),
      text: safeTrim(excerpt.text, 2000),
    })),
    recentMessages: recentMessages.map((message) => ({
      role: safeTrim(message.role, 20),
      text: safeTrim(message.text, 500),
    })),
  });

  const response = await fetch(`${GEMINI_API_URL}/${DEFAULT_MODEL}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: prompt,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 900,
        responseMimeType: "application/json",
        responseJsonSchema: {
          type: "object",
          properties: {
            answer: {
              type: "string",
              description:
                "A student-friendly answer that is easy to read aloud. Start with a short explanation, then a short Key points section.",
            },
            summary: {
              type: "array",
              description: "Short revision bullets extracted from the answer.",
              items: {
                type: "string",
              },
              minItems: 2,
              maxItems: 5,
            },
          },
          required: ["answer", "summary"],
          propertyOrdering: ["answer", "summary"],
        },
      },
    }),
  });

  const payload = await response.json();

  if (!response.ok) {
    const message = payload?.error?.message || "Gemini API request failed.";
    return Response.json({ error: message }, { status: response.status });
  }

  const text =
    payload?.candidates
      ?.flatMap((candidate) => candidate.content?.parts || [])
      ?.map((part) => part.text)
      ?.filter(Boolean)
      ?.join("\n");

  if (!text) {
    const blockedReason = payload?.promptFeedback?.blockReason;
    return Response.json(
      { error: blockedReason ? `Gemini blocked the request: ${blockedReason}.` : "Gemini returned an empty response." },
      { status: 502 },
    );
  }

  try {
    const parsed = parseModelJson(text);

    return Response.json({
      answer: typeof parsed.answer === "string" ? parsed.answer : "No answer was returned.",
      summary: Array.isArray(parsed.summary) ? parsed.summary.slice(0, 5) : [],
      citations,
    });
  } catch (error) {
    const fallback = fallbackAnswerFromText(text);

    return Response.json({
      answer: fallback.answer || "No answer was returned.",
      summary: fallback.summary,
      citations,
      parseFallback: true,
    });
  }
}
