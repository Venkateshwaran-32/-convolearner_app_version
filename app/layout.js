import "./globals.css";
import { AppShell } from "../components/app-shell";
import { ConvoProvider } from "../components/convo-provider";

export const metadata = {
  title: "ConvoLearner App Version",
  description: "Route-based study workspace for PDF-grounded chat, documents, and subject notes.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <ConvoProvider>
          <AppShell>{children}</AppShell>
        </ConvoProvider>
      </body>
    </html>
  );
}
