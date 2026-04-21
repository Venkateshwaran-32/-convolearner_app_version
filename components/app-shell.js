"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useConvo } from "./convo-provider";

export function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data, promptAddSubject, loadDemoSubject, resetAll } = useConvo();

  if (!data) {
    return <main className="loading">Loading ConvoLearner App...</main>;
  }

  const selectedSubjectId = data.selectedSubjectId;

  function handleAddSubject() {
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

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">:)</div>
          <p className="eyebrow">ConvoLearner</p>
          <h1>Find what clicks.</h1>
          <p className="sidebar-copy">
            Upload class PDFs, pick a study mode, and talk through the topic until it makes sense.
          </p>
        </div>

        <div className="sidebar-actions">
          <button className="primary-btn" type="button" onClick={handleAddSubject}>
            New Subject
          </button>
          <button className="ghost-btn" type="button" onClick={handleLoadDemo}>
            Load Demo
          </button>
        </div>

        <nav className="main-nav" aria-label="Main navigation">
          <Link href="/" className={`main-nav-link${pathname === "/" ? " active" : ""}`}>
            <span aria-hidden="true">01</span>
            Home
          </Link>
        </nav>

        <section className="sidebar-section">
          <div className="section-title-row">
            <h2>Subjects</h2>
            <span className="sidebar-count">{data.subjects.length}</span>
          </div>
          <div className="subject-nav-list">
            {data.subjects.map((subject) => {
              const href = `/subjects/${subject.id}`;
              const isActive = subject.id === selectedSubjectId && pathname.startsWith(`/subjects/${subject.id}`);

              return (
                <Link
                  key={subject.id}
                  href={href}
                  className={`subject-nav-card${isActive ? " active" : ""}`}
                >
                  <span className="subject-index" aria-hidden="true">:)</span>
                  <strong>{subject.name}</strong>
                  <span>{subject.documents.length} PDFs</span>
                  <span>{subject.messages.length} messages</span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="sidebar-section sidebar-footnote">
          <h2>Workspace</h2>
          <p>Use the browser back button to move naturally between overview, documents, and chat pages.</p>
          <button className="ghost-btn danger-btn" type="button" onClick={resetAll}>
            Reset App Data
          </button>
        </section>
      </aside>

      <div className="app-main">{children}</div>
    </div>
  );
}
