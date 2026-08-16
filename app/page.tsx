"use client";

import { useCallback, useRef, useState } from "react";
import type { CompareResponse, Finding, FindingSeverity } from "@/lib/types";

const SEVERITY_STYLES: Record<FindingSeverity, string> = {
  Critical: "border-l-crimson text-crimson",
  High: "border-l-signal text-signal",
  Medium: "border-l-wire text-wire",
  Low: "border-l-mint text-mint"
};

function UploadZone({
  label,
  sublabel,
  image,
  onFile
}: {
  label: string;
  sublabel: string;
  image: string | null;
  onFile: (dataUrl: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => onFile(reader.result as string);
      reader.readAsDataURL(file);
    },
    [onFile]
  );

  return (
    <div
      className={`relative flex-1 min-h-[280px] rounded-sm border transition-colors ${
        isDragOver ? "border-signal bg-panel2" : "border-hairline bg-panel"
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <div className="flex items-center justify-between px-4 py-2 border-b border-hairline">
        <span className="font-mono text-xs tracking-widest text-paper/70 uppercase">
          {label}
        </span>
        <span className="font-mono text-[10px] text-paper/40">{sublabel}</span>
      </div>

      <button
        type="button"
        className="focus-ring w-full h-[232px] flex items-center justify-center overflow-hidden"
        onClick={() => inputRef.current?.click()}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={`${label} preview`}
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <div className="text-center px-6">
            <div className="w-10 h-10 mx-auto mb-3 border border-hairline rotate-45" />
            <p className="font-mono text-xs text-paper/50">
              Drop screenshot or click to browse
            </p>
          </div>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}

function FindingCard({ finding }: { finding: Finding }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(finding.jiraMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className={`border-l-4 bg-panel rounded-sm border border-hairline ${SEVERITY_STYLES[finding.severity]}`}
    >
      <div className="p-4">
        <div className="flex items-start justify-between gap-4 mb-2">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-paper/40">{finding.id}</span>
            <span className="font-mono text-[10px] uppercase tracking-widest px-2 py-0.5 border border-hairline rounded-sm text-paper/60">
              {finding.category}
            </span>
            <span
              className={`font-mono text-[10px] uppercase tracking-widest ${SEVERITY_STYLES[finding.severity].split(" ")[1]}`}
            >
              {finding.severity}
            </span>
          </div>
          <button
            onClick={handleCopy}
            className="focus-ring font-mono text-[10px] uppercase tracking-widest text-paper/50 hover:text-signal border border-hairline rounded-sm px-2 py-1 whitespace-nowrap"
          >
            {copied ? "Copied" : "Copy Jira"}
          </button>
        </div>

        <h3 className="font-display text-lg text-paper mb-2">{finding.title}</h3>
        <p className="font-body text-sm text-paper/70 mb-3">{finding.description}</p>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-panel2 rounded-sm p-3">
            <p className="font-mono text-[10px] uppercase tracking-widest text-paper/40 mb-1">
              Legacy UI
            </p>
            <p className="font-body text-sm text-paper/80">{finding.legacyBehavior}</p>
          </div>
          <div className="bg-panel2 rounded-sm p-3">
            <p className="font-mono text-[10px] uppercase tracking-widest text-paper/40 mb-1">
              New UI
            </p>
            <p className="font-body text-sm text-paper/80">{finding.newUiBehavior}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [legacyImage, setLegacyImage] = useState<string | null>(null);
  const [newImage, setNewImage] = useState<string | null>(null);
  const [context, setContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompareResponse | null>(null);

  const canRun = legacyImage && newImage && !loading;

  const runComparison = async () => {
    if (!legacyImage || !newImage) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ legacyImage, newImage, context })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong.");
      } else {
        setResult(data);
      }
    } catch (e: any) {
      setError(e?.message ?? "Network error.");
    } finally {
      setLoading(false);
    }
  };

  const exportAllMarkdown = () => {
    if (!result) return;
    const blob = new Blob(
      [result.findings.map((f) => f.jiraMarkdown).join("\n---\n\n")],
      { type: "text/markdown" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "parity-findings.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="bg-grid bg-grid min-h-screen">
      <div className="max-w-5xl mx-auto px-6 py-14">
        <header className="mb-10">
          <div className="flex items-baseline gap-3 mb-2">
            <h1 className="font-display font-bold text-4xl tracking-tight text-paper">
              Parity Scope
            </h1>
            <span className="font-mono text-xs text-signal tracking-widest uppercase">
              v1.0
            </span>
          </div>
          <p className="font-body text-paper/60 max-w-2xl">
            Upload a Legacy UI screenshot and a New UI screenshot of the same screen.
            Claude inspects both and returns structured parity findings, ready to paste
            into Jira.
          </p>
        </header>

        <section className="flex flex-col md:flex-row gap-4 mb-4">
          <UploadZone
            label="Legacy UI"
            sublabel="baseline"
            image={legacyImage}
            onFile={setLegacyImage}
          />
          <UploadZone
            label="New UI"
            sublabel="candidate"
            image={newImage}
            onFile={setNewImage}
          />
        </section>

        <section className="mb-6">
          <label className="font-mono text-[10px] uppercase tracking-widest text-paper/40 mb-2 block">
            Context (optional) — e.g. screen name, what you're validating
          </label>
          <textarea
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="e.g. Executive & Operational Dashboard — Global Filter panel sync to tile-level display"
            className="focus-ring w-full bg-panel border border-hairline rounded-sm px-3 py-2 text-sm text-paper placeholder:text-paper/30 font-body"
            rows={2}
          />
        </section>

        <button
          disabled={!canRun}
          onClick={runComparison}
          className="focus-ring w-full md:w-auto px-6 py-3 rounded-sm bg-signal text-ink font-display font-semibold tracking-wide disabled:opacity-30 disabled:cursor-not-allowed hover:bg-signal/90 transition-colors"
        >
          {loading ? "Comparing…" : "Run Comparison"}
        </button>

        {error && (
          <div className="mt-6 border border-crimson/50 bg-crimson/10 rounded-sm p-4 font-mono text-sm text-crimson">
            {error}
          </div>
        )}

        {result && (
          <section className="mt-10">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-hairline">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-paper/40 mb-1">
                  Summary
                </p>
                <p className="font-body text-paper/80 max-w-xl">{result.summary}</p>
              </div>
              <div className="text-right shrink-0 pl-6">
                <p className="font-mono text-[10px] uppercase tracking-widest text-paper/40 mb-1">
                  Match Score
                </p>
                <p className="font-display text-4xl text-signal">{result.matchScore}%</p>
              </div>
            </div>

            {result.findings.length > 0 && (
              <div className="flex items-center justify-between mb-4">
                <p className="font-mono text-xs text-paper/50 uppercase tracking-widest">
                  {result.findings.length} finding
                  {result.findings.length === 1 ? "" : "s"}
                </p>
                <button
                  onClick={exportAllMarkdown}
                  className="focus-ring font-mono text-[10px] uppercase tracking-widest text-paper/60 hover:text-signal border border-hairline rounded-sm px-3 py-1.5"
                >
                  Export all as .md
                </button>
              </div>
            )}

            <div className="flex flex-col gap-3">
              {result.findings.map((f) => (
                <FindingCard key={f.id} finding={f} />
              ))}
            </div>

            {result.findings.length === 0 && (
              <div className="border border-mint/40 bg-mint/10 rounded-sm p-6 text-center">
                <p className="font-body text-mint">
                  No material parity differences detected.
                </p>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
