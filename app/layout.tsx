import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Parity Scope — Legacy vs New UI Diff Checker",
  description:
    "Upload a Legacy UI screenshot and a New UI screenshot. Get structured, Jira-ready parity findings in seconds."
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-body bg-ink min-h-screen">{children}</body>
    </html>
  );
}
