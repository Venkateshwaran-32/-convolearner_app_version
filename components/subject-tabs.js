"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabDefinitions = [
  { key: "overview", label: "Overview", href: (subjectId) => `/subjects/${subjectId}` },
  { key: "documents", label: "Documents", href: (subjectId) => `/subjects/${subjectId}/documents` },
  { key: "chat", label: "Chat", href: (subjectId) => `/subjects/${subjectId}/chat` },
  { key: "flashcards", label: "Flashcards", href: (subjectId) => `/subjects/${subjectId}/flashcards` },
];

export function SubjectTabs({ subjectId }) {
  const pathname = usePathname();

  return (
    <nav className="subject-tabs" aria-label="Subject sections">
      {tabDefinitions.map((tab) => {
        const href = tab.href(subjectId);
        const isActive = pathname === href;

        return (
          <Link key={tab.key} href={href} className={`subject-tab${isActive ? " active" : ""}`}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
