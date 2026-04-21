"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { SubjectTabs } from "../../../components/subject-tabs";
import { useConvo } from "../../../components/convo-provider";
import { formatDate, formatDateTime } from "../../../lib/convo-data";

export default function SubjectOverviewPage() {
  const params = useParams();
  const subjectId = params.subjectId;
  const { data, getSubject, setSelectedSubjectId, refreshSummary } = useConvo();
  const subject = getSubject(subjectId);

  useEffect(() => {
    if (subjectId) {
      setSelectedSubjectId(subjectId);
    }
  }, [subjectId]);

  if (!data) {
    return <main className="loading">Loading subject...</main>;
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

  const latestDocument = subject.documents[0] || null;
  const latestMessage = subject.messages[subject.messages.length - 1] || null;
  const launchCards = [
    {
      label: "UPLOAD",
      copy: "Attach the PDFs that should guide every answer.",
      href: `/subjects/${subject.id}/documents`,
    },
    {
      label: "TALK",
      copy: "Ask by typing or voice and get grounded replies.",
      href: `/subjects/${subject.id}/chat`,
    },
    {
      label: "REVIEW",
      copy: "Turn the session into short revision bullets.",
      href: `/subjects/${subject.id}`,
    },
    {
      label: "CARDS",
      copy: "Flip saved facts when you are ready to recall.",
      href: `/subjects/${subject.id}/flashcards`,
    },
  ];

  return (
    <main className="screen">
      <header className="screen-header subject-hero">
        <div>
          <p className="eyebrow">Subject Overview</p>
          <h2>{subject.name}</h2>
          <p className="screen-copy">
            Choose the next move. Upload source material, start a voice chat, or review what you already learned.
          </p>
        </div>
        <div className="header-actions">
          <Link href={`/subjects/${subject.id}/documents`} className="primary-btn">
            Open Documents
          </Link>
          <Link href={`/subjects/${subject.id}/chat`} className="ghost-btn">
            Open Chat
          </Link>
        </div>
      </header>

      <SubjectTabs subjectId={subject.id} />

      <section className="mode-strip subject-launch-grid" aria-label="Subject actions">
        {launchCards.map((card, index) => (
          <Link key={card.label} href={card.href} className="mode-tile action-tile">
            <span className="mode-number">{String(index + 1).padStart(2, "0")}</span>
            <strong>{card.label}</strong>
            <p>{card.copy}</p>
          </Link>
        ))}
      </section>

      <section className="screen-grid">
        <section className="card metrics-card">
          <div className="metric-box">
            <span className="metric-label">PDF Sources</span>
            <strong>{subject.documents.length}</strong>
          </div>
          <div className="metric-box">
            <span className="metric-label">Messages</span>
            <strong>{subject.messages.length}</strong>
          </div>
          <div className="metric-box">
            <span className="metric-label">Summary Bullets</span>
            <strong>{subject.summary.length}</strong>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3>Latest source</h3>
              <p className="card-copy">Most recent uploaded PDF for this subject.</p>
            </div>
          </div>
          {latestDocument ? (
            <div className="info-card">
              <strong>{latestDocument.name}</strong>
              <span>{latestDocument.pages} pages</span>
              <span>Uploaded {formatDate(latestDocument.uploadedAt)}</span>
            </div>
          ) : (
            <div className="empty-state">No PDFs uploaded yet. Open Documents to add your source material.</div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3>Revision notes</h3>
              <p className="card-copy">Recent takeaways generated from this subject’s session.</p>
            </div>
            <button className="ghost-btn" type="button" onClick={() => refreshSummary(subject.id)}>
              Refresh Notes
            </button>
          </div>
          <ul className="notes-list">
            {subject.summary.map((bullet, index) => (
              <li key={`${bullet}-${index}`}>{bullet}</li>
            ))}
          </ul>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3>Latest conversation</h3>
              <p className="card-copy">Most recent assistant or user message in this subject.</p>
            </div>
          </div>
          {latestMessage ? (
            <div className="activity-item">
              <div className="activity-item-heading">
                <strong>{latestMessage.role === "assistant" ? "Assistant" : "You"}</strong>
                <span>Last updated {formatDateTime(latestMessage.createdAt)}</span>
              </div>
              <p>{latestMessage.text}</p>
            </div>
          ) : (
            <div className="empty-state">No chat activity yet. Open Chat to ask your first question.</div>
          )}
        </section>
      </section>
    </main>
  );
}
