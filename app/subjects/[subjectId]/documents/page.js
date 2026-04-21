"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { SubjectTabs } from "../../../../components/subject-tabs";
import { useConvo } from "../../../../components/convo-provider";
import { formatDate } from "../../../../lib/convo-data";

export default function SubjectDocumentsPage() {
  const params = useParams();
  const subjectId = params.subjectId;
  const { data, getSubject, setSelectedSubjectId, uploadPdfs, processingStatus } = useConvo();
  const subject = getSubject(subjectId);

  useEffect(() => {
    if (subjectId) {
      setSelectedSubjectId(subjectId);
    }
  }, [subjectId]);

  if (!data) {
    return <main className="loading">Loading documents...</main>;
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

  return (
    <main className="screen">
      <header className="screen-header">
        <div>
          <p className="eyebrow">Documents</p>
          <h2>{subject.name}</h2>
          <p className="screen-copy">
            Upload PDFs here. Their extracted text will be used by the chat page for grounded answers.
          </p>
        </div>
      </header>

      <SubjectTabs subjectId={subject.id} />

      <section className="screen-grid documents-layout">
        <section className="card">
          <div className="card-header">
            <div>
              <h3>Feed the tutor</h3>
              <p className="card-copy">Drop in the exact notes you want ConvoLearner to understand.</p>
            </div>
            <span className="pill">{subject.documents.length} files</span>
          </div>

          <label className="upload-box" htmlFor="pdf-upload-input">
            <input
              id="pdf-upload-input"
              type="file"
              accept="application/pdf"
              multiple
              onChange={(event) => {
                uploadPdfs(subject.id, event.target.files);
                event.target.value = "";
              }}
            />
            <span className="upload-face" aria-hidden="true">:)</span>
            <span className="upload-title">Drop PDFs here or click to upload</span>
            <span className="upload-copy">
              Files are attached to this subject and become available on the chat screen.
            </span>
          </label>

          <div className="status-line" aria-live="polite">
            {processingStatus || "No uploads in progress."}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3>Attached PDFs</h3>
              <p className="card-copy">Latest uploads appear first.</p>
            </div>
          </div>

          <div className="document-list">
            {subject.documents.length === 0 ? (
              <div className="empty-state">No PDFs uploaded yet. Add at least one source before starting chat.</div>
            ) : (
              subject.documents.map((document) => (
                <article key={document.id} className="document-item">
                  <strong>{document.name}</strong>
                  <span>{document.pages} pages</span>
                  <span>Uploaded {formatDate(document.uploadedAt)}</span>
                </article>
              ))
            )}
          </div>
        </section>
      </section>
    </main>
  );
}
