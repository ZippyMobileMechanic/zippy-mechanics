"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { api, when } from "@/lib/client";

type Question = { id: string; area: string; prompt: string; choices: string[]; answered: number | null };
type Tier = { payoutPercent: number; ownerPercent: number; label: string };
type Status = {
  submittedAttempts: number;
  bestScore: number | null;
  passed: boolean;
  passedScore: number | null;
  tier: Tier | null;
  payoutPercent: number;
  payoutOverride: boolean;
  canStart: boolean;
  retakeAvailableAt: string | null;
  lastResult: { scorePercent: number; correctCount: number; passed: boolean; payoutPercent: number | null; submittedAt: string } | null;
};
type Result = {
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  passed: boolean;
  tier: Tier | null;
  payoutPercent: number;
  retakeAvailableAt: string | null;
};

export default function SkillsTestPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [attemptId, setAttemptId] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const me = await api<{ user: { role: string } | null }>("/api/me");
    if (!me.user || me.user.role !== "mechanic") {
      router.replace("/login");
      return;
    }
    const data = await api<{ status: Status; attempt: { id: string; questions: Question[] } | null }>("/api/mechanic/test");
    setStatus(data.status);
    if (data.attempt) {
      setAttemptId(data.attempt.id);
      setQuestions(data.attempt.questions);
      const saved: Record<string, number> = {};
      for (const q of data.attempt.questions) if (q.answered !== null) saved[q.id] = q.answered;
      setAnswers(saved);
      const firstOpen = data.attempt.questions.findIndex((q) => q.answered === null);
      setIndex(firstOpen === -1 ? data.attempt.questions.length - 1 : firstOpen);
    }
  }, [router]);

  useEffect(() => {
    void load().catch(() => router.replace("/login"));
  }, [load, router]);

  async function start() {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const data = await api<{ attempt: { id: string; questions: Question[] } }>("/api/mechanic/test", { method: "POST" });
      setAttemptId(data.attempt.id);
      setQuestions(data.attempt.questions);
      setAnswers({});
      setIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the test.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(choice: number) {
    const q = questions[index];
    setAnswers((current) => ({ ...current, [q.id]: choice }));
    try {
      await api("/api/mechanic/test/answer", { method: "POST", body: JSON.stringify({ attemptId, questionId: q.id, choice }) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that answer.");
    }
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ result: Result }>("/api/mechanic/test/submit", { method: "POST", body: JSON.stringify({ attemptId }) });
      setResult(data.result);
      setAttemptId("");
      setQuestions([]);
      const fresh = await api<{ status: Status }>("/api/mechanic/test");
      setStatus(fresh.status);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the test.");
    } finally {
      setBusy(false);
    }
  }

  const inTest = Boolean(attemptId) && questions.length > 0;
  const q = questions[index];
  const answeredCount = questions.filter((item) => answers[item.id] !== undefined).length;

  return (
    <main className="shell">
      <Brand href="/mechanic" />
      <span className="pill" style={{ marginTop: 16, display: "inline-flex" }}>ASE-style skills test</span>
      <h1 style={{ marginTop: 6 }}>Mechanic skills test</h1>
      <p className="muted">
        50 original multiple-choice questions on engine repair, transmission, drivetrain, suspension and steering, brakes, electrical, HVAC, engine performance, and safety.
        This is a Zippy ASE-style skills test. It is not the official ASE exam, and Zippy is not affiliated with ASE.
      </p>
      {error ? <div className="error">{error}</div> : null}

      {result ? (
        <div className="card stack" id="test-result">
          <h2>{result.passed ? "You passed" : "Not passed yet"}</h2>
          <div className="spread"><span>Score</span><strong style={{ fontSize: 28 }}>{result.scorePercent}%</strong></div>
          <div className="muted">{result.correctCount} of {result.totalQuestions} correct</div>
          {result.passed && result.tier ? (
            <>
              <div className="notice">{result.tier.label}</div>
              <div className="spread"><span>Your share of each job&apos;s labor, travel, and flat fees</span><strong>{result.payoutPercent}%</strong></div>
              <div className="spread"><span>User fee (25%)</span><strong>{100 - result.payoutPercent}%</strong></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Everyone pays it, even the owner. Keeps Zippy running and funds bonuses and holiday pay for our mechanics and tow operators.</div>
              <p className="muted">Parts and roadside batteries always go 100% to you. The owner reviews your application next.</p>
            </>
          ) : (
            <p className="muted">
              A score of 80% or higher is needed to pass and be approved.
              {result.retakeAvailableAt ? " You can retake the test after " + when(result.retakeAvailableAt) + "." : ""}
            </p>
          )}
          <Link className="btn primary block" href="/mechanic">Back to the mechanic desk</Link>
        </div>
      ) : null}

      {!result && inTest && q ? (
        <div className="stack" id="test-question">
          <div className="spread">
            <strong>Question {index + 1} of {questions.length}</strong>
            <span className="muted">{answeredCount} answered</span>
          </div>
          <div className="test-progress" aria-label="Progress"><div style={{ width: ((index + 1) / questions.length) * 100 + "%" }} /></div>
          <div className="card stack">
            <span className="pill ink" style={{ alignSelf: "flex-start" }}>{q.area}</span>
            <h2 style={{ fontSize: 20 }}>{q.prompt}</h2>
            <div className="stack">
              {q.choices.map((choice, i) => (
                <button
                  type="button"
                  key={i}
                  className={"test-choice " + (answers[q.id] === i ? "on" : "")}
                  onClick={() => void choose(i)}
                >
                  <span className="test-letter">{String.fromCharCode(65 + i)}</span>
                  <span>{choice}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn secondary" style={{ flex: 1 }} disabled={index === 0} onClick={() => setIndex(index - 1)}>Back</button>
            {index < questions.length - 1 ? (
              <button type="button" className="btn primary" style={{ flex: 1 }} disabled={answers[q.id] === undefined} onClick={() => setIndex(index + 1)}>Next</button>
            ) : (
              <button type="button" className="btn primary" style={{ flex: 1 }} disabled={busy || answeredCount < questions.length} onClick={() => void submit()}>
                {busy ? "Scoring…" : "Submit test"}
              </button>
            )}
          </div>
          {index === questions.length - 1 && answeredCount < questions.length ? (
            <p className="muted">Answer every question before submitting. Use Back to review skipped questions.</p>
          ) : null}
        </div>
      ) : null}

      {!result && !inTest && status ? (
        <div className="card stack">
          {status.passed ? (
            <>
              <h2>Passed: {status.passedScore}%</h2>
              {status.tier ? <div className="notice">{status.tier.label}</div> : null}
              <div className="spread"><span>Your payout percent</span><strong>{status.payoutPercent}%{status.payoutOverride ? " (set by the owner)" : ""}</strong></div>
            </>
          ) : status.lastResult && !status.lastResult.passed ? (
            <>
              <h2>Last score: {status.lastResult.scorePercent}%</h2>
              <p className="muted">
                80% is needed to pass.
                {status.retakeAvailableAt ? " You can retake the test after " + when(status.retakeAvailableAt) + "." : " You can retake the test now."}
              </p>
            </>
          ) : (
            <>
              <h2>Take the test to be approved</h2>
              <p className="muted">One question per screen. Your score sets your payout tier: 100% gives you 75% of each job, 90–99% gives 70%, and 80–89% gives 65%. Below 80% does not pass, and you can retake after 7 days.</p>
            </>
          )}
          <div className="muted">Attempts submitted: {status.submittedAttempts}</div>
          {!status.passed && status.canStart ? (
            <button className="btn primary block" disabled={busy} onClick={() => void start()}>{busy ? "Starting…" : "Start the skills test"}</button>
          ) : null}
          <Link className="btn secondary block" href="/mechanic">Back to the mechanic desk</Link>
        </div>
      ) : null}
    </main>
  );
}
