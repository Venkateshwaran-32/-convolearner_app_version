"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useConvo } from "../components/convo-provider";
import { formatDate, getRecentActivity, trimSentence } from "../lib/convo-data";

export default function HomePage() {
  const { data, promptAddSubject, loadDemoSubject } = useConvo();
  const router = useRouter();

  if (!data) {
    return <main className="loading">Loading subjects...</main>;
  }

  function handleCreateSubject() {
    const subject = promptAddSubject();
    if (subject) {
      router.push(`/subjects/${subject.id}`);
    }
  }

  function handleLoadDemo() {
    const subject = loadDemoSubject();
    if (subject) {
      router.push(`/subjects/${subject.id}`);
    }
  }

  const totalDocuments = data.subjects.reduce((sum, subject) => sum + subject.documents.length, 0);
  const totalMessages = data.subjects.reduce((sum, subject) => sum + subject.messages.length, 0);
  const studyModes = [
    { label: "EXPLAIN", copy: "Break down notes into simple language." },
    { label: "QUIZ", copy: "Turn source material into recall practice." },
    { label: "VOICE", copy: "Talk through a topic hands-free." },
    { label: "FLASHCARDS", copy: "Save facts into quick review cards." },
  ];

  return (
    <main className="screen">
      <header className="screen-header home-hero">
        <div className="hero-copy-block">
          <p className="eyebrow">Study from your own PDFs</p>
          <h2 className="home-hero-title">
            Stop scrolling.
            <span>Start understanding.</span>
          </h2>
          <p className="screen-copy">
            Upload class material, ask anything, and get clear study help built from the notes you already have.
          </p>
        </div>
        <div className="hero-stat-stack" aria-label="Workspace stats">
          <span><strong>{data.subjects.length}</strong> subjects</span>
          <span><strong>{totalDocuments}</strong> PDFs</span>
          <span><strong>{totalMessages}</strong> turns</span>
        </div>
        <div className="header-actions">
          <button className="primary-btn" type="button" onClick={handleCreateSubject}>
            Create Subject
          </button>
          <button className="ghost-btn" type="button" onClick={handleLoadDemo}>
            Add Demo Subject
          </button>
        </div>
      </header>

      <section className="mode-strip" aria-label="Study modes">
        {studyModes.map((mode, index) => (
          <div className="mode-tile" key={mode.label}>
            <span className="mode-number">{String(index + 1).padStart(2, "0")}</span>
            <strong>{mode.label}</strong>
            <p>{mode.copy}</p>
          </div>
        ))}
      </section>

      <section className="screen-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h3>All subjects</h3>
              <p className="card-copy">Choose a space to continue studying.</p>
            </div>
            <span className="pill">{data.subjects.length} total</span>
          </div>

          <div className="subject-home-grid">
            {data.subjects.map((subject) => {
              const activity = getRecentActivity(subject);

              return (
                <Link key={subject.id} href={`/subjects/${subject.id}`} className="subject-home-card">
                  <div className="card-stat-row">
                    <span className="smiley-chip" aria-hidden="true">:)</span>
                    <strong>{subject.name}</strong>
                    <span className="pill subtle">{subject.documents.length} PDFs</span>
                  </div>
                  <p className="subject-home-copy">
                    {subject.summary[0] || "Open this subject to manage material and continue the chat."}
                  </p>
                  <div className="subject-home-meta">
                    <span>{subject.messages.length} messages</span>
                    <span>
                      {activity ? `Updated ${formatDate(activity.createdAt)}` : "No recent activity"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3>Recent activity</h3>
              <p className="card-copy">Quick glance at the latest conversation or upload signal per subject.</p>
            </div>
          </div>

          <div className="activity-list">
            {data.subjects.map((subject) => {
              const activity = getRecentActivity(subject);

              return (
                <div key={subject.id} className="activity-item">
                  <span className="activity-token" aria-hidden="true">:)</span>
                  <strong>{subject.name}</strong>
                  <p>
                    {activity ? trimSentence(activity.text, 120) : "No chat activity yet. Upload a PDF and start asking."}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </section>
    </main>
  );
}
