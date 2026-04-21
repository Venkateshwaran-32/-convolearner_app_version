export const STORAGE_KEY = "convolearner-app-version-v1";

function ensureFlashcards(value) {
  return Array.isArray(value) ? value : [];
}

function ensureSubjectShape(subject) {
  return {
    ...subject,
    flashcards: ensureFlashcards(subject.flashcards),
  };
}

export function normalizeStoredState(state) {
  if (!state || !Array.isArray(state.subjects) || state.subjects.length === 0) {
    return createStarterState();
  }

  return {
    ...state,
    subjects: state.subjects.map(ensureSubjectShape),
    selectedSubjectId: state.selectedSubjectId || state.subjects[0].id,
  };
}

export function createStarterState() {
  const starterId = crypto.randomUUID();

  return {
    subjects: [
      {
        id: starterId,
        name: "Chemistry",
        documents: [
          {
            id: crypto.randomUUID(),
            name: "Getting Started",
            pages: 0,
            uploadedAt: new Date().toISOString(),
            text:
              "Upload chemistry topic PDFs here. Ask about definitions, reactions, equations, comparisons, and examples. The assistant will answer from the extracted document text.",
          },
        ],
        messages: [
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text:
              "Upload PDFs for this subject, then ask by text or voice. I will answer using the extracted content stored in this workspace.",
            createdAt: new Date().toISOString(),
            citation: "",
          },
        ],
        summary: [
          "Create a subject for each class you study.",
          "Upload PDFs into the selected subject.",
          "Use the microphone or text box to ask questions.",
        ],
        flashcards: [
          {
            id: crypto.randomUUID(),
            question: "What is ConvoLearner used for in Chemistry?",
            answer:
              "It stores subject PDFs, supports grounded chat, and helps turn study sessions into revision material.",
            source: "Getting Started",
            createdAt: new Date().toISOString(),
          },
        ],
      },
    ],
    selectedSubjectId: starterId,
  };
}

export function createSubject(name) {
  return {
    id: crypto.randomUUID(),
    name,
    documents: [],
    messages: [
      {
        id: crypto.randomUUID(),
        role: "assistant",
        text:
          "Upload PDFs for this subject, then ask by text or voice. I will answer using the extracted content stored in this workspace.",
        createdAt: new Date().toISOString(),
        citation: "",
      },
    ],
    summary: [
      "Start a chat to generate revision bullets for this subject.",
      "Each summary is built from your recent conversation.",
    ],
    flashcards: [],
  };
}

export function createDemoSubject() {
  const demo = createSubject("Biology Demo");
  demo.documents = [
    {
      id: crypto.randomUUID(),
      name: "cell-transport-demo.pdf",
      pages: 3,
      uploadedAt: new Date().toISOString(),
      text:
        "Diffusion is the passive movement of particles from a region of higher concentration to a region of lower concentration. Osmosis is the movement of water across a partially permeable membrane from a region of higher water potential to lower water potential. Active transport moves substances against the concentration gradient and requires energy in the form of ATP. Cell membranes are selectively permeable and regulate movement into and out of the cell.",
    },
  ];
  demo.summary = [
    "Passive transport includes diffusion and osmosis.",
    "Active transport requires energy and moves against the gradient.",
  ];
  demo.flashcards = [
    {
      id: crypto.randomUUID(),
      question: "What is diffusion?",
      answer:
        "Diffusion is the passive movement of particles from a region of higher concentration to a region of lower concentration.",
      source: "cell-transport-demo.pdf",
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      question: "What does active transport require?",
      answer: "Active transport requires energy in the form of ATP and moves substances against the concentration gradient.",
      source: "cell-transport-demo.pdf",
      createdAt: new Date().toISOString(),
    },
  ];
  return demo;
}

function normalize(text) {
  return text.toLowerCase();
}

function extractTerms(text) {
  return text
    .split(/[^a-z0-9]+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 2)
    .filter((term, index, array) => array.indexOf(term) === index);
}

function chunkText(text) {
  return text
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => {
      if (part.length <= 420) return [part];
      return part.match(/.{1,420}(\s|$)/g)?.map((item) => item.trim()) || [part];
    });
}

function scoreChunk(chunk, questionTerms) {
  const normalizedChunk = normalize(chunk);
  let score = 0;

  for (const term of questionTerms) {
    if (normalizedChunk.includes(term)) {
      score += Math.max(2, term.length / 3);
    }
  }

  return score;
}

export function trimSentence(text, maxLength) {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 3).trim()}...`;
}

function firstMeaningfulLine(text) {
  return (
    text
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.length > 0 && !line.startsWith("Based on your uploaded material")) ||
    text.trim()
  );
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString();
}

export function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function answerFromDocuments(subject, question) {
  const normalizedQuestion = normalize(question);
  const questionTerms = extractTerms(normalizedQuestion);
  const candidates = [];

  for (const document of subject.documents) {
    const chunks = chunkText(document.text);

    for (const chunk of chunks) {
      const score = scoreChunk(chunk, questionTerms);
      if (score > 0) {
        candidates.push({
          score,
          chunk,
          citation: document.name,
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const topMatches = candidates.slice(0, 6);

  if (topMatches.length === 0) {
    return {
      fallbackText:
        "I do not have enough matching material in the uploaded PDFs for that question yet. Upload a more relevant PDF or ask about a topic that appears in the selected subject.",
      excerpts: [],
      citations: [],
    };
  }

  return {
    fallbackText: "",
    excerpts: topMatches.map((match) => ({
      source: match.citation,
      text: match.chunk,
    })),
    citations: Array.from(new Set(topMatches.map((match) => match.citation))),
  };
}

export function buildSummary(subject) {
  const questions = subject.messages.filter((message) => message.role === "user").slice(-4);
  const answers = subject.messages.filter((message) => message.role === "assistant").slice(-4);

  if (questions.length === 0) {
    return [
      "Start a chat to generate revision bullets for this subject.",
      "Each summary is built from your recent conversation.",
    ];
  }

  const bullets = [];

  for (const question of questions) {
    bullets.push(`Reviewed: ${trimSentence(question.text, 92)}`);
  }

  for (const answer of answers.slice(-2)) {
    bullets.push(`Key takeaway: ${trimSentence(firstMeaningfulLine(answer.text), 110)}`);
  }

  return bullets.slice(0, 6);
}

export function buildLocalFallbackAnswer(question, material) {
  if (!material.excerpts || material.excerpts.length === 0) {
    return {
      text:
        "I could not find enough matching content in your uploaded PDFs. Upload a more relevant PDF or ask about a topic that appears in the selected subject.",
      citation: "",
    };
  }

  const combined = material.excerpts
    .slice(0, 3)
    .map((excerpt) => excerpt.text)
    .join(" ");
  const concise = combined.length > 520 ? `${combined.slice(0, 520).trim()}...` : combined;

  return {
    text: [
      `I could not reach the AI API, so I used a local fallback answer for "${question}":`,
      concise,
      "When your API quota is fixed, the assistant will return full model-generated explanations again.",
    ].join("\n\n"),
    citation: material.citations.join(", "),
  };
}

export function getRecentActivity(subject) {
  return subject.messages[subject.messages.length - 1] || null;
}

function splitIntoSentences(text) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 40);
}

function createQuestionFromSentence(sentence, subjectName) {
  const clean = sentence.replace(/\s+/g, " ").trim();
  const isMatch = clean.match(/^(.+?)\s+is\s+(.+)$/i);
  if (isMatch) {
    return `What is ${isMatch[1].trim()}?`;
  }

  const areMatch = clean.match(/^(.+?)\s+are\s+(.+)$/i);
  if (areMatch) {
    return `What are ${areMatch[1].trim()}?`;
  }

  const requiresMatch = clean.match(/^(.+?)\s+requires\s+(.+)$/i);
  if (requiresMatch) {
    return `What does ${requiresMatch[1].trim()} require?`;
  }

  const includesMatch = clean.match(/^(.+?)\s+includes\s+(.+)$/i);
  if (includesMatch) {
    return `What does ${includesMatch[1].trim()} include?`;
  }

  return `In ${subjectName}, what should you know about this idea?`;
}

export function generateFlashcards(subject, topic = "") {
  const normalizedTopic = topic.trim().toLowerCase();
  const cards = [];

  for (const document of subject.documents) {
    const sentences = splitIntoSentences(document.text);

    for (const sentence of sentences) {
      if (normalizedTopic && !sentence.toLowerCase().includes(normalizedTopic)) {
        continue;
      }

      cards.push({
        id: crypto.randomUUID(),
        question: createQuestionFromSentence(sentence, subject.name),
        answer: trimSentence(sentence, 220),
        source: document.name,
        createdAt: new Date().toISOString(),
      });

      if (cards.length >= 8) {
        return cards;
      }
    }
  }

  if (cards.length > 0) {
    return cards;
  }

  return subject.summary.slice(0, 6).map((bullet) => ({
    id: crypto.randomUUID(),
    question: normalizedTopic
      ? `What should I remember about ${topic.trim()}?`
      : `What is a key revision point in ${subject.name}?`,
    answer: bullet,
    source: "Subject summary",
    createdAt: new Date().toISOString(),
  }));
}
