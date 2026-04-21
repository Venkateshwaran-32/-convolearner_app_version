"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  STORAGE_KEY,
  answerFromDocuments,
  buildLocalFallbackAnswer,
  buildSummary,
  createDemoSubject,
  createStarterState,
  createSubject,
  generateFlashcards,
  normalizeStoredState,
} from "../lib/convo-data";

const ConvoContext = createContext(null);

let pdfModulePromise = null;

function normalizeVoiceName(value) {
  return value.toLowerCase();
}

function scoreVoice(voice) {
  const name = normalizeVoiceName(`${voice.name} ${voice.voiceURI}`);
  let score = 0;

  if (voice.lang?.toLowerCase().startsWith("en")) {
    score += 8;
  }

  if (voice.default) {
    score += 3;
  }

  if (/(female|woman|samantha|victoria|karen|moira|ava|allison|serena|zira|aria|sara|susan|kathy|zoe|lisa)/.test(name)) {
    score += 15;
  }

  if (/(male|man|daniel|alex|fred|jorge|tom|david|aaron|onyx|echo|fable)/.test(name)) {
    score -= 8;
  }

  return score;
}

function pickFemaleStyledVoice(voices) {
  if (!Array.isArray(voices) || voices.length === 0) {
    return null;
  }

  const ranked = [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a));
  return ranked[0] || null;
}

async function loadPdfJs() {
  if (!pdfModulePromise) {
    pdfModulePromise = import("pdfjs-dist/build/pdf.mjs").then((module) => {
      module.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return module;
    });
  }

  return pdfModulePromise;
}

export function ConvoProvider({ children }) {
  const [data, setData] = useState(null);
  const [processingStatus, setProcessingStatus] = useState("");
  const [assistantNotice, setAssistantNotice] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [voiceAvailabilityNotice, setVoiceAvailabilityNotice] = useState("");
  const [availableVoices, setAvailableVoices] = useState([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      setData(raw ? normalizeStoredState(JSON.parse(raw)) : createStarterState());
    } catch {
      setData(createStarterState());
    }
  }, []);

  useEffect(() => {
    if (!data) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    function loadVoices() {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setAvailableVoices(voices);
      }
    }

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  useEffect(() => {
    if (availableVoices.length === 0) {
      setVoiceAvailabilityNotice("Using browser voice fallback. Female sound depends on this device.");
      return;
    }

    const selectedVoice = pickFemaleStyledVoice(availableVoices);
    if (!selectedVoice) {
      setVoiceAvailabilityNotice("Using browser voice fallback. No strong female-style voice was found.");
      return;
    }

    const name = normalizeVoiceName(selectedVoice.name);
    if (/(male|man|daniel|alex|fred|jorge|tom|david|aaron|onyx|echo|fable)/.test(name)) {
      setVoiceAvailabilityNotice("Using browser voice fallback with higher pitch. This device may not have a clearly female voice.");
      return;
    }

    setVoiceAvailabilityNotice(`Using browser female-style voice: ${selectedVoice.name}.`);
  }, [availableVoices]);

  function stopSpeech() {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  async function speak(text, options = {}) {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setVoiceAvailabilityNotice("Browser speech is not available here.");
      options.onEnd?.();
      return;
    }

    stopSpeech();

    try {
      const selectedVoice = pickFemaleStyledVoice(availableVoices);
      const utterance = new SpeechSynthesisUtterance(text.replace(/\n+/g, " ").slice(0, 1200));

      if (selectedVoice) {
        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice.lang;
      }

      utterance.pitch = 1.38;
      utterance.rate = 1.02;
      utterance.onstart = () => {
        options.onStart?.();
      };
      utterance.onend = () => {
        options.onEnd?.();
      };
      utterance.onerror = () => {
        setVoiceAvailabilityNotice("Browser voice playback failed. Text response is still available.");
        options.onEnd?.();
      };

      window.speechSynthesis.speak(utterance);
    } catch (error) {
      setVoiceAvailabilityNotice(
        error instanceof Error ? `Browser voice unavailable: ${error.message}` : "Browser voice unavailable.",
      );
      options.onEnd?.();
    }
  }

  async function testAssistantVoice(options = {}) {
    return speak(
      "Hello. I am your ConvoLearner assistant voice. This is a short test of the browser based female style voice.",
      options,
    );
  }

  function setSelectedSubjectId(subjectId) {
    setData((current) => (current ? { ...current, selectedSubjectId: subjectId } : current));
  }

  function updateSubject(subjectId, updater) {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        subjects: current.subjects.map((subject) =>
          subject.id === subjectId ? updater(subject) : subject,
        ),
      };
    });
  }

  function getSubject(subjectId) {
    if (!data) return null;
    return data.subjects.find((subject) => subject.id === subjectId) || null;
  }

  function addSubject(name) {
    const trimmed = name?.trim();
    if (!trimmed) return null;

    const subject = createSubject(trimmed);
    setData((current) => ({
      ...current,
      subjects: [...current.subjects, subject],
      selectedSubjectId: subject.id,
    }));
    return subject;
  }

  function promptAddSubject() {
    const name = window.prompt("Enter a subject name");
    if (!name || !name.trim()) return null;
    return addSubject(name);
  }

  function loadDemoSubject() {
    if (!data) return null;
    const existing = data.subjects.find((subject) => subject.name === "Biology Demo");
    if (existing) {
      setSelectedSubjectId(existing.id);
      return existing;
    }

    const demo = createDemoSubject();
    setData((current) => ({
      ...current,
      subjects: [...current.subjects, demo],
      selectedSubjectId: demo.id,
    }));
    return demo;
  }

  function resetAll() {
    if (!window.confirm("Delete all subjects, uploaded PDFs, chats, and summaries stored in this app?")) {
      return;
    }

    const starter = createStarterState();
    setData(starter);
    setAssistantNotice("");
    setProcessingStatus("");
    window.localStorage.removeItem(STORAGE_KEY);
  }

  async function uploadPdfs(subjectId, fileList) {
    const files = Array.from(fileList || []);
    const targetSubject = getSubject(subjectId);
    if (!targetSubject || files.length === 0) return;

    try {
      const pdfjs = await loadPdfJs();

      for (const file of files) {
        setProcessingStatus(`Processing ${file.name}...`);
        const buffer = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: buffer }).promise;
        const textParts = [];

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const content = await page.getTextContent();
          const pageText = content.items
            .map((item) => item.str)
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();

          if (pageText) {
            textParts.push(pageText);
          }
        }

        updateSubject(subjectId, (subject) => ({
          ...subject,
          documents: [
            {
              id: crypto.randomUUID(),
              name: file.name,
              pages: pdf.numPages,
              uploadedAt: new Date().toISOString(),
              text: textParts.join("\n\n"),
            },
            ...subject.documents,
          ],
          messages: [
            ...subject.messages,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              text: `Added ${file.name}. You can now ask questions based on this PDF.`,
              createdAt: new Date().toISOString(),
              citation: file.name,
            },
          ],
        }));
      }

      updateSubject(subjectId, (subject) => ({ ...subject, summary: buildSummary(subject) }));
      setProcessingStatus("Upload complete.");
      window.setTimeout(() => setProcessingStatus(""), 1800);
    } catch (error) {
      console.error(error);
      setProcessingStatus("PDF processing failed. Try another PDF.");
    }
  }

  function refreshSummary(subjectId) {
    const subject = getSubject(subjectId);
    if (!subject) return;
    updateSubject(subjectId, (currentSubject) => ({
      ...currentSubject,
      summary: buildSummary(currentSubject),
    }));
  }

  function generateSubjectFlashcards(subjectId, topic = "") {
    const subject = getSubject(subjectId);
    if (!subject) return;

    updateSubject(subjectId, (currentSubject) => ({
      ...currentSubject,
      flashcards: generateFlashcards(currentSubject, topic),
    }));
  }

  async function sendMessage(subjectId, question, options = {}) {
    const subject = getSubject(subjectId);
    const trimmedQuestion = question.trim();
    if (!subject || !trimmedQuestion || isAsking) return false;

    const userMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text: trimmedQuestion,
      createdAt: new Date().toISOString(),
      citation: "",
    };

    updateSubject(subjectId, (currentSubject) => ({
      ...currentSubject,
      messages: [...currentSubject.messages, userMessage],
    }));
    setIsAsking(true);
    setAssistantNotice("");

    const relevantMaterial = answerFromDocuments(subject, trimmedQuestion);

    if (relevantMaterial.excerpts.length === 0) {
      const fallbackMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        text: relevantMaterial.fallbackText,
        createdAt: new Date().toISOString(),
        citation: "",
      };

      updateSubject(subjectId, (currentSubject) => {
        const updated = {
          ...currentSubject,
          messages: [...currentSubject.messages, fallbackMessage],
        };
        return { ...updated, summary: buildSummary(updated) };
      });
      setIsAsking(false);
      if (options.speakResponse !== false) {
        await speak(fallbackMessage.text, options);
      }
      return true;
    }

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subjectName: subject.name,
          question: trimmedQuestion,
          excerpts: relevantMaterial.excerpts,
          citations: relevantMaterial.citations,
          recentMessages: subject.messages.slice(-6).map((message) => ({
            role: message.role,
            text: message.text,
          })),
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || "Gemini request failed.");
      }

      const assistantMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        text: payload.answer,
        createdAt: new Date().toISOString(),
        citation: (payload.citations || []).join(", "),
      };

      updateSubject(subjectId, (currentSubject) => {
        const updatedMessages = [...currentSubject.messages, assistantMessage];
        return {
          ...currentSubject,
          messages: updatedMessages,
          summary:
            Array.isArray(payload.summary) && payload.summary.length > 0
              ? payload.summary
              : buildSummary({
                  ...currentSubject,
                  messages: updatedMessages,
                }),
        };
      });

      if (options.speakResponse !== false) {
        await speak(payload.answer, options);
      }
      return true;
    } catch (error) {
      console.error(error);
      const errorText = error instanceof Error ? error.message : "API request failed.";
      const localFallback = buildLocalFallbackAnswer(trimmedQuestion, relevantMaterial);
      const notice = errorText.toLowerCase().includes("quota")
        ? "Gemini quota exceeded. Showing a local PDF-based fallback answer."
        : "Gemini request failed. Showing a local PDF-based fallback answer.";

      setAssistantNotice(notice);

      const errorMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        text: localFallback.text,
        createdAt: new Date().toISOString(),
        citation: localFallback.citation,
      };

      updateSubject(subjectId, (currentSubject) => {
        const updated = {
          ...currentSubject,
          messages: [...currentSubject.messages, errorMessage],
        };
        return { ...updated, summary: buildSummary(updated) };
      });
      if (options.speakResponse !== false) {
        await speak(localFallback.text, options);
      }
      return true;
    } finally {
      setIsAsking(false);
    }
  }

  const value = useMemo(
    () => ({
      data,
      processingStatus,
      assistantNotice,
      isAsking,
      voiceAvailabilityNotice,
      stopSpeech,
      testAssistantVoice,
      selectedSubject: data?.subjects.find((subject) => subject.id === data.selectedSubjectId) || null,
      setSelectedSubjectId,
      getSubject,
      promptAddSubject,
      addSubject,
      loadDemoSubject,
      resetAll,
      uploadPdfs,
      refreshSummary,
      generateSubjectFlashcards,
      sendMessage,
    }),
    [data, processingStatus, assistantNotice, isAsking, voiceAvailabilityNotice],
  );

  return <ConvoContext.Provider value={value}>{children}</ConvoContext.Provider>;
}

export function useConvo() {
  const value = useContext(ConvoContext);
  if (!value) {
    throw new Error("useConvo must be used within ConvoProvider.");
  }
  return value;
}
