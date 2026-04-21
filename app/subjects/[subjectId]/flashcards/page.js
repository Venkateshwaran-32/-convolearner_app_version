"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SubjectTabs } from "../../../../components/subject-tabs";
import { useConvo } from "../../../../components/convo-provider";
import { formatDateTime } from "../../../../lib/convo-data";

export default function SubjectFlashcardsPage() {
  const params = useParams();
  const subjectId = params.subjectId;
  const { data, getSubject, setSelectedSubjectId, generateSubjectFlashcards } = useConvo();
  const subject = getSubject(subjectId);
  const [topicInput, setTopicInput] = useState("");
  const [revealedCards, setRevealedCards] = useState({});

  useEffect(() => {
    if (subjectId) {
      setSelectedSubjectId(subjectId);
    }
  }, [subjectId]);

  if (!data) {
    return <main className="loading">Loading flashcards...</main>;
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

  function toggleCard(cardId) {
    setRevealedCards((current) => ({
      ...current,
      [cardId]: !current[cardId],
    }));
  }

  function handleGenerate() {
    generateSubjectFlashcards(subject.id, topicInput);
    setRevealedCards({});
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <div>
          <p className="eyebrow">Flashcards</p>
          <h2>{subject.name}</h2>
          <p className="screen-copy">
            Generate quick study cards from this subject’s PDFs and revision summary.
          </p>
        </div>
      </header>

      <SubjectTabs subjectId={subject.id} />

      <section className="screen-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h3>Create flashcards</h3>
              <p className="card-copy">
                Enter a topic like chemical bonding or leave it blank to generate general cards for this subject.
              </p>
            </div>
            <span className="pill">{subject.flashcards.length} cards</span>
          </div>

          <div className="flashcard-controls">
            <input
              type="text"
              value={topicInput}
              onChange={(event) => setTopicInput(event.target.value)}
              placeholder="Optional topic focus"
              aria-label="Flashcard topic focus"
            />
            <button className="primary-btn" type="button" onClick={handleGenerate}>
              Generate Flashcards
            </button>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3>Study set</h3>
              <p className="card-copy">Tap a card to reveal the answer and source.</p>
            </div>
          </div>

          <div className="flashcard-grid">
            {subject.flashcards.length === 0 ? (
              <div className="empty-state">No flashcards yet. Generate a set for this subject first.</div>
            ) : (
              subject.flashcards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  className={`flashcard${revealedCards[card.id] ? " revealed" : ""}`}
                  onClick={() => toggleCard(card.id)}
                >
                  <span className="flashcard-label">Question</span>
                  <strong>{card.question}</strong>
                  <span className="flashcard-meta">Created {formatDateTime(card.createdAt)}</span>
                  {revealedCards[card.id] ? (
                    <>
                      <span className="flashcard-label answer-label">Answer</span>
                      <p>{card.answer}</p>
                      <span className="message-citation">Source: {card.source}</span>
                    </>
                  ) : (
                    <span className="flashcard-hint">Tap to reveal answer</span>
                  )}
                </button>
              ))
            )}
          </div>
        </section>
      </section>
    </main>
  );
}
