"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SubjectTabs } from "../../../../components/subject-tabs";
import { useConvo } from "../../../../components/convo-provider";
import { formatDateTime } from "../../../../lib/convo-data";

export default function SubjectChatPage() {
  const params = useParams();
  const subjectId = params.subjectId;
  const {
    data,
    getSubject,
    setSelectedSubjectId,
    sendMessage,
    isAsking,
    assistantNotice,
    voiceAvailabilityNotice,
    stopSpeech,
    testAssistantVoice,
  } = useConvo();
  const subject = getSubject(subjectId);
  const [chatInput, setChatInput] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("Mic idle");
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState(null);
  const [voiceSessionActive, setVoiceSessionActive] = useState(false);
  const [voicePhase, setVoicePhase] = useState("idle");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const endReasonRef = useRef("idle");
  const voiceSessionActiveRef = useRef(false);

  useEffect(() => {
    if (subjectId) {
      setSelectedSubjectId(subjectId);
    }
  }, [subjectId]);

  useEffect(() => {
    voiceSessionActiveRef.current = voiceSessionActive;
  }, [voiceSessionActive]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceStatus("Use Chrome or Edge");
      return;
    }

    const instance = new SpeechRecognition();
    instance.lang = "en-US";
    instance.continuous = false;
    instance.interimResults = false;
    instance.onstart = () => {
      endReasonRef.current = "listening";
      setIsListening(true);
      setVoiceStatus("Listening...");
      setVoicePhase("listening");
    };
    instance.onend = () => {
      setIsListening(false);
      if (endReasonRef.current === "manual-stop") {
        setVoiceStatus(voiceSessionActiveRef.current ? "Voice session ready" : "Mic idle");
        setVoicePhase(voiceSessionActiveRef.current ? "ready" : "idle");
      }
      if (endReasonRef.current === "listen-error") {
        setVoicePhase("error");
      }
      endReasonRef.current = "idle";
    };
    instance.onerror = (event) => {
      endReasonRef.current = "listen-error";
      setIsListening(false);
      setVoiceStatus(`Mic error: ${event.error}`);
      setVoicePhase("error");
    };
    instance.onresult = async (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(" ")
        .trim();

      if (transcript) {
        endReasonRef.current = "awaiting-send";
        setLiveTranscript(transcript);
        setChatInput(transcript);
        setVoiceStatus("Sending voice turn...");
        setVoicePhase("thinking");
        const didSend = await sendMessage(subject.id, transcript, {
          onStart: () => {
            setVoiceStatus("Speaking...");
            setVoicePhase("speaking");
          },
          onEnd: () => {
            setVoiceStatus(voiceSessionActiveRef.current ? "Voice session ready" : "Mic idle");
            setVoicePhase(voiceSessionActiveRef.current ? "ready" : "idle");
          },
        });
        if (didSend) {
          setChatInput("");
        }
        return;
      }

      setVoiceStatus(voiceSessionActiveRef.current ? "Voice session ready" : "Mic idle");
      setVoicePhase(voiceSessionActiveRef.current ? "ready" : "idle");
    };

    setRecognition(instance);
    return () => {
      instance.stop();
      stopSpeech();
    };
  }, [subject?.id, stopSpeech]);

  if (!data) {
    return <main className="loading">Loading chat...</main>;
  }

  if (!subject) {
    return (
      <main className="screen">
        <section className="card">
          <h3>Subject not found</h3>
          <p className="card-copy">This subject does not exist in the app-version storage.</p>
          <Link href="/" className="primary-btn">
            Back to Subjects Home
          </Link>
        </section>
      </main>
    );
  }

  async function handleSendMessage() {
    const question = chatInput.trim();
    if (!question) return;
    const didSend = await sendMessage(subject.id, question);
    if (didSend) {
      setChatInput("");
    }
  }

  function startListening() {
    if (!recognition) return;
    if (isListening || isAsking) return;
    setLiveTranscript("");
    recognition.start();
  }

  function handleVoiceToggle() {
    if (!recognition) return;

    if (voiceSessionActive) {
      endReasonRef.current = "manual-stop";
      recognition.stop();
      stopSpeech();
      setVoiceSessionActive(false);
      setVoiceStatus("Mic idle");
      setVoicePhase("idle");
      return;
    }

    setVoiceSessionActive(true);
    setVoiceStatus("Voice session starting...");
    setVoicePhase("ready");
    startListening();
  }

  function handleManualMicPress() {
    if (!recognition) return;
    if (isListening) {
      endReasonRef.current = "manual-stop";
      recognition.stop();
      return;
    }
    startListening();
  }

  async function handleTestAiVoice() {
    setIsTestingVoice(true);
    setVoiceStatus("Testing AI voice...");
    setVoicePhase("speaking");

    await testAssistantVoice({
      onStart: () => {
        setVoiceStatus("Playing AI voice...");
        setVoicePhase("speaking");
      },
      onEnd: () => {
        setVoiceStatus(voiceSessionActiveRef.current ? "Voice session ready" : "Mic idle");
        setVoicePhase(voiceSessionActiveRef.current ? "ready" : "idle");
        setIsTestingVoice(false);
      },
    });
  }

  function getVoicePhaseLabel() {
    if (voicePhase === "listening") return "Listening";
    if (voicePhase === "thinking") return "Thinking";
    if (voicePhase === "speaking") return "Speaking";
    if (voicePhase === "error") return "Error";
    if (voicePhase === "ready") return "Ready";
    return "Idle";
  }

  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  const filteredMessages = subject.messages.filter((message) => {
    if (!normalizedSearchQuery) return true;

    const haystack = [message.role, message.text, message.citation, formatDateTime(message.createdAt)]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(normalizedSearchQuery);
  });
  const promptStarters = [
    "Explain this topic like I am new to it.",
    "Quiz me on the most important ideas.",
    "Give me an exam-style answer.",
    "Summarize what I should memorize.",
  ];

  return (
    <main className="screen">
      <header className="screen-header chat-hero">
        <div>
          <p className="eyebrow">Live Study Chat</p>
          <h2>{subject.name}</h2>
          <p className="screen-copy">
            Choose a prompt, speak a question, or type a follow-up. The tutor stays grounded in your PDFs.
          </p>
        </div>
        <span className={`pill${recognition ? "" : " subtle"}`}>{voiceStatus}</span>
      </header>

      <SubjectTabs subjectId={subject.id} />

      <section className="chat-screen">
        <section className="voice-panel">
          <div className="voice-panel-header">
            <div>
              <h3><span aria-hidden="true">:)</span> Live voice conversation</h3>
              <p className="card-copy">
                Run a faster back-and-forth study session with browser speech input and spoken Gemini replies.
              </p>
            </div>
            <div className="voice-panel-status">
              <span className={`pill voice-phase-pill phase-${voicePhase}`}>{getVoicePhaseLabel()}</span>
              <span className={`pill${recognition ? "" : " subtle"}`}>{voiceStatus}</span>
            </div>
          </div>

          <div className="voice-panel-actions">
            <button className="primary-btn" type="button" onClick={handleVoiceToggle} disabled={!recognition}>
              {voiceSessionActive ? "End Voice Session" : "Start Voice Session"}
            </button>
            <button
              className={`ghost-btn${isListening ? " listening-btn" : ""}`}
              type="button"
              onClick={handleManualMicPress}
              disabled={!recognition || isAsking || voicePhase === "speaking"}
            >
              {isListening ? "Stop Listening" : voiceSessionActive ? "Listen For Next Turn" : "Press to Speak"}
            </button>
            <button
              className="ghost-btn"
              type="button"
              onClick={handleTestAiVoice}
              disabled={isAsking || isListening || isTestingVoice}
            >
              {isTestingVoice ? "Testing Voice..." : "Test Voice"}
            </button>
          </div>

          <div className="voice-settings-row">
            <span className="voice-setting-label">Assistant voice</span>
            <span className="voice-fixed-pill">Browser female-style voice</span>
          </div>

          <div className="prompt-chip-row" aria-label="Prompt starters">
            {promptStarters.map((prompt) => (
              <button
                key={prompt}
                className="prompt-chip"
                type="button"
                onClick={() => setChatInput(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="voice-transcript-box">
            <span className="voice-transcript-label">Latest voice transcript</span>
            <p>{liveTranscript || "Your captured voice turn will appear here before the next reply."}</p>
          </div>
          {voiceAvailabilityNotice ? <p className="voice-note">{voiceAvailabilityNotice}</p> : null}
        </section>

        <section className="chat-search-panel">
          <div>
            <h3>Search past conversation</h3>
            <p className="card-copy">Find earlier questions, answers, sources, or dates inside this subject.</p>
          </div>
          <div className="chat-search-controls">
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search messages, sources, or a date..."
              aria-label="Search past conversation"
            />
            <span className="pill subtle">
              {filteredMessages.length} of {subject.messages.length}
            </span>
          </div>
        </section>

        <div className="chat-log">
          {filteredMessages.map((message) => (
            <article key={message.id} className={`message-card ${message.role}`}>
              <div className="message-row">
                <strong>{message.role === "assistant" ? "Assistant" : "You"}</strong>
                <span>{formatDateTime(message.createdAt)}</span>
              </div>
              <p>{message.text}</p>
              {message.citation ? <span className="message-citation">Source: {message.citation}</span> : null}
            </article>
          ))}
          {filteredMessages.length === 0 ? (
            <div className="empty-state">No past conversation matched that search.</div>
          ) : null}
        </div>

        <div className="chat-composer">
          <div className="composer-heading">
            <span>Ask from this subject’s uploaded material</span>
            <span>Ctrl/Cmd + Enter to send</span>
          </div>
          <textarea
            rows={4}
            placeholder="Ask about a definition, comparison, process, or example..."
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                handleSendMessage();
              }
            }}
          />
          <div className="composer-actions">
            <button
              className={`ghost-btn${isListening ? " listening-btn" : ""}`}
              type="button"
              onClick={handleManualMicPress}
              disabled={!recognition || isAsking || voicePhase === "speaking"}
            >
              {isListening ? "Stop Listening" : "Press to Speak"}
            </button>
            <button className="primary-btn" type="button" onClick={handleSendMessage} disabled={isAsking}>
              {isAsking ? "Thinking..." : "Send"}
            </button>
          </div>
          {assistantNotice ? <p className="status-line">{assistantNotice}</p> : null}
        </div>
      </section>
    </main>
  );
}
