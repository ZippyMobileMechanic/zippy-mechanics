import { sql } from "./db";
import { SKILLS_QUESTIONS, SKILLS_QUESTION_BY_ID } from "./skills-questions";

export const TEST_QUESTION_COUNT = SKILLS_QUESTIONS.length;
export const RETAKE_DAYS = 7;

export type Tier = { payoutPercent: number; ownerPercent: number; label: string };

/** Score to payout tier. Below 80% fails and has no tier. */
export function tierForScore(scorePercent: number): Tier | null {
  if (scorePercent >= 100) return { payoutPercent: 75, ownerPercent: 25, label: "Top tier: mechanic 75%, Zippy 25%" };
  if (scorePercent >= 90) return { payoutPercent: 70, ownerPercent: 30, label: "Tier 2: mechanic 70%, Zippy 30%" };
  if (scorePercent >= 80) return { payoutPercent: 65, ownerPercent: 35, label: "Tier 3: mechanic 65%, Zippy 35%" };
  return null;
}

export type AttemptRow = {
  id: string;
  mechanic_id: string;
  question_order: string[];
  choice_orders: Record<string, number[]>;
  answers: Record<string, number>;
  correct_count: number | null;
  score_percent: number | null;
  payout_percent: number | null;
  passed: boolean | null;
  started_at: string;
  submitted_at: string | null;
};

function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export async function attemptsFor(mechanicId: string): Promise<AttemptRow[]> {
  return sql<AttemptRow>(
    "select * from mechanic_test_attempts where mechanic_id = $1 order by started_at desc",
    [mechanicId],
  );
}

export async function bestPassedAttempt(mechanicId: string): Promise<AttemptRow | null> {
  const rows = await sql<AttemptRow>(
    "select * from mechanic_test_attempts where mechanic_id = $1 and submitted_at is not null and passed order by score_percent desc, submitted_at desc limit 1",
    [mechanicId],
  );
  return rows[0] ?? null;
}

export type TestStatus = {
  attempts: number;
  submittedAttempts: number;
  bestScore: number | null;
  passed: boolean;
  passedScore: number | null;
  tier: Tier | null;
  payoutPercent: number;
  payoutOverride: boolean;
  inProgressAttemptId: string | null;
  canStart: boolean;
  retakeAvailableAt: string | null;
  lastResult: { scorePercent: number; correctCount: number; passed: boolean; payoutPercent: number | null; submittedAt: string } | null;
};

export async function testStatus(mechanicId: string): Promise<TestStatus> {
  const attempts = await attemptsFor(mechanicId);
  const submitted = attempts.filter((a) => a.submitted_at);
  const passedAttempts = submitted.filter((a) => a.passed);
  const best = passedAttempts.sort((a, b) => (b.score_percent ?? 0) - (a.score_percent ?? 0))[0] ?? null;
  const profile = await sql<{ payout_percent: number; payout_percent_override: boolean }>(
    "select payout_percent, payout_percent_override from mechanic_profiles where user_id = $1",
    [mechanicId],
  );
  const open = attempts.find((a) => !a.submitted_at) ?? null;
  const last = submitted[0] ?? null;
  let retakeAvailableAt: string | null = null;
  let canStart = passedAttempts.length === 0;
  if (canStart && last && !last.passed) {
    const next = new Date(new Date(last.submitted_at as string).getTime() + RETAKE_DAYS * 24 * 60 * 60 * 1000);
    if (next.getTime() > Date.now()) {
      retakeAvailableAt = next.toISOString();
      canStart = false;
    }
  }
  const scores = submitted.map((a) => a.score_percent ?? 0);
  return {
    attempts: attempts.length,
    submittedAttempts: submitted.length,
    bestScore: scores.length ? Math.max(...scores) : null,
    passed: passedAttempts.length > 0,
    passedScore: best?.score_percent ?? null,
    tier: best ? tierForScore(best.score_percent ?? 0) : null,
    payoutPercent: profile[0]?.payout_percent ?? 75,
    payoutOverride: profile[0]?.payout_percent_override ?? false,
    inProgressAttemptId: open?.id ?? null,
    canStart: canStart || Boolean(open),
    retakeAvailableAt,
    lastResult: last
      ? { scorePercent: last.score_percent ?? 0, correctCount: last.correct_count ?? 0, passed: Boolean(last.passed), payoutPercent: last.payout_percent, submittedAt: last.submitted_at as string }
      : null,
  };
}

/** Start a new attempt with shuffled questions and shuffled choices, or resume the open one. */
export async function startAttempt(mechanicId: string): Promise<{ attempt: AttemptRow } | { error: string; status: number }> {
  const status = await testStatus(mechanicId);
  if (status.inProgressAttemptId) {
    const rows = await sql<AttemptRow>("select * from mechanic_test_attempts where id = $1", [status.inProgressAttemptId]);
    return { attempt: rows[0] };
  }
  if (status.passed) return { error: "You already passed the skills test.", status: 400 };
  if (!status.canStart) {
    return { error: "You can retake the skills test on " + new Date(status.retakeAvailableAt as string).toLocaleString("en-US", { timeZone: "America/Chicago" }) + " CT.", status: 400 };
  }
  const order = shuffled(SKILLS_QUESTIONS.map((q) => q.id));
  const choiceOrders: Record<string, number[]> = {};
  for (const q of SKILLS_QUESTIONS) choiceOrders[q.id] = shuffled(q.choices.map((_, i) => i));
  const id = crypto.randomUUID();
  await sql(
    "insert into mechanic_test_attempts (id, mechanic_id, question_order, choice_orders) values ($1, $2, $3::jsonb, $4::jsonb)",
    [id, mechanicId, JSON.stringify(order), JSON.stringify(choiceOrders)],
  );
  const rows = await sql<AttemptRow>("select * from mechanic_test_attempts where id = $1", [id]);
  return { attempt: rows[0] };
}

/** Questions for the client: text and choices in this attempt's order, never the correct answer. */
export function clientQuestions(attempt: AttemptRow) {
  return attempt.question_order
    .map((qid) => {
      const q = SKILLS_QUESTION_BY_ID[qid];
      if (!q) return null;
      const order = attempt.choice_orders[qid] ?? q.choices.map((_, i) => i);
      return {
        id: q.id,
        area: q.area,
        prompt: q.prompt,
        choices: order.map((originalIndex) => q.choices[originalIndex]),
        answered: attempt.answers[qid] !== undefined ? attempt.answers[qid] : null,
      };
    })
    .filter((q) => q !== null);
}

/** Save one answer. The value is the index of the choice as displayed in this attempt. */
export async function saveAnswer(attempt: AttemptRow, questionId: string, displayedIndex: number): Promise<boolean> {
  if (!attempt.question_order.includes(questionId)) return false;
  const order = attempt.choice_orders[questionId] ?? [];
  if (!Number.isInteger(displayedIndex) || displayedIndex < 0 || displayedIndex >= order.length) return false;
  const answers = { ...attempt.answers, [questionId]: displayedIndex };
  await sql("update mechanic_test_attempts set answers = $2::jsonb where id = $1 and submitted_at is null", [attempt.id, JSON.stringify(answers)]);
  return true;
}

/** Score on the server and, if this is the best pass, set the mechanic's payout tier. */
export async function submitAttempt(attempt: AttemptRow) {
  let correct = 0;
  for (const qid of attempt.question_order) {
    const q = SKILLS_QUESTION_BY_ID[qid];
    const displayed = attempt.answers[qid];
    if (!q || displayed === undefined) continue;
    const order = attempt.choice_orders[qid] ?? q.choices.map((_, i) => i);
    if (order[displayed] === q.answer) correct += 1;
  }
  const total = attempt.question_order.length || TEST_QUESTION_COUNT;
  const score = Math.round((correct / total) * 100);
  const tier = tierForScore(score);
  await sql(
    "update mechanic_test_attempts set submitted_at = now(), correct_count = $2, score_percent = $3, payout_percent = $4, passed = $5 where id = $1 and submitted_at is null",
    [attempt.id, correct, score, tier?.payoutPercent ?? null, Boolean(tier)],
  );
  if (tier) {
    const best = await bestPassedAttempt(attempt.mechanic_id);
    const bestTier = tierForScore(best?.score_percent ?? score) ?? tier;
    await sql(
      "update mechanic_profiles set payout_percent = $2, updated_at = now() where user_id = $1 and not payout_percent_override",
      [attempt.mechanic_id, bestTier.payoutPercent],
    );
  }
  const status = await testStatus(attempt.mechanic_id);
  return {
    correctCount: correct,
    totalQuestions: total,
    scorePercent: score,
    passed: Boolean(tier),
    tier,
    payoutPercent: status.payoutPercent,
    retakeAvailableAt: status.retakeAvailableAt,
  };
}
