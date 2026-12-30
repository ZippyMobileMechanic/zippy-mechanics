"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppNav } from "@/components/AppNav";
import { EmptyState } from "@/components/EmptyState";
import { Brand } from "@/components/Brand";
import { JobCard, type JobSummary } from "@/components/JobCard";
import { MechanicBonuses, SignOnBonusBar } from "@/components/MechanicBonuses";
import { AgreementBanner } from "@/components/AgreementBanner";
import { PartsBreakdown, type PartsBreakdownView } from "@/components/PartsBreakdown";
import { api, money, when } from "@/lib/client";

type PayoutJob = {
  id: string;
  customerName: string;
  scheduledAt: string;
  status: string;
  totalCents: number;
  laborCoveredCents: number;
  platformFeeCents: number;
  mechanicPayoutCents: number;
  payoutState: "owed" | "paid_out" | "upcoming";
  payoutPaidAt: string | null;
  payoutMethod?: string;
  payoutNote?: string;
  partsBreakdown?: PartsBreakdownView | null;
};

type Earnings = {
  payoutCents: number;
  pendingCents: number;
  completedJobs: number;
  platformFeesCents: number;
  platformFeePercent?: number;
  owedCents?: number;
  paidOutCents?: number;
  upcomingCents?: number;
  payoutJobs?: PayoutJob[];
};

type TestSummary = {
  passed: boolean;
  passedScore: number | null;
  payoutPercent: number;
  submittedAttempts: number;
  lastResult: { scorePercent: number } | null;
};

export default function MechanicHome() {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [earnings, setEarnings] = useState<Earnings>({ payoutCents: 0, pendingCents: 0, completedJobs: 0, platformFeesCents: 0 });
  const [error, setError] = useState("");
  const [test, setTest] = useState<TestSummary | null>(null);

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const me = await api<{ user: { email: string; role: string } | null; mechanicStatus: string | null }>("/api/me");
        if (!me.user || me.user.role !== "mechanic") {
          router.replace("/login");
          return;
        }
        if (me.mechanicStatus === "draft" || me.mechanicStatus === "rejected") {
          router.replace("/mechanic/onboarding");
          return;
        }
        void api<{ status: TestSummary }>("/api/mechanic/test").then((t) => { if (!stop) setTest(t.status); }).catch(() => undefined);
        const [jobData, earn] = await Promise.all([
          api<{ jobs: JobSummary[] }>("/api/jobs"),
          api<typeof earnings>("/api/mechanic/earnings"),
        ]);
        if (!stop) {
          setStatus(me.mechanicStatus ?? "");
          setJobs(jobData.jobs);
          setEarnings(earn);
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "Could not load the dashboard.");
      }
    }
    void load();
    const timer = setInterval(() => void load(), 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [router]);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  const incoming = jobs.filter((job) => job.status === "requested");
  const active = jobs.filter((job) => ["accepted", "en_route", "in_progress"].includes(job.status));

  return (
    <main className="shell">
      <header className="topbar">
        <Brand href="/mechanic" />
        <button className="btn ghost" onClick={() => void logout()}>Log out</button>
      </header>
      <h1>Mechanic desk</h1>
      <AgreementBanner />
      <SignOnBonusBar />
      <p className="muted">Independent contractor dashboard for nearby Zippy jobs.</p>
      {status === "pending" ? (
        <div className="notice">Your application is waiting for Michael to approve it. You will see jobs after approval.</div>
      ) : null}
      {test ? (
        <Link className="card stack" href="/mechanic/test" style={{ marginTop: 12 }}>
          <div className="spread">
            <strong>ASE-style skills test</strong>
            <span className={"pill " + (test.passed ? "mint" : "")}>{test.passed ? "Passed " + test.passedScore + "%" : test.lastResult ? "Last score " + test.lastResult.scorePercent + "%" : "Not taken yet"}</span>
          </div>
          <div className="muted">
            {test.passed
              ? "Your payout: " + test.payoutPercent + "% of each job's labor, travel, and flat fees. Parts and batteries are 100% yours."
              : "Required before the owner can approve you. 80% or higher passes. Attempts submitted: " + test.submittedAttempts + "."}
          </div>
        </Link>
      ) : null}
      {error ? <div className="error">{error}</div> : null}
      <div className="notice" data-no-collect style={{ marginTop: 12 }}><strong>Do not collect payment. Customers pay Zippy directly.</strong> Zippy pays you your share.</div>
      <div className="card stack" style={{ marginTop: 12 }}>
        <div className="spread"><span>Earnings owed by Zippy</span><strong>{money(earnings.owedCents ?? 0)}</strong></div>
        <div className="spread"><span>Paid by Zippy</span><strong>{money(earnings.paidOutCents ?? 0)}</strong></div>
        <div className="spread"><span>Upcoming (paid, not completed)</span><span>{money(earnings.upcomingCents ?? 0)}</span></div>
        <div className="spread"><span>Completed jobs</span><span>{earnings.completedJobs}</span></div>
        <div className="muted">
          Customers pay Zippy. Your payout tier from the ASE-style skills test gives you
          {" "}{test?.payoutPercent ?? 100 - (earnings.platformFeePercent ?? 25)}% of each job&apos;s labor, travel, and flat fees, and Zippy keeps the rest.
          Booking parts and roadside batteries are 100% yours. For Service mode parts you are reimbursed the full part cost,
          and the parts markup is split by your tier, the same as labor. User fees (25%) on completed jobs: {money(earnings.platformFeesCents)}.
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Everyone pays it, even the owner. Keeps Zippy running and funds bonuses and holiday pay for our mechanics and tow operators.</div>
        </div>
      </div>
      <MechanicBonuses />
      {(earnings.payoutJobs ?? []).length > 0 ? (
        <section className="stack" style={{ marginTop: 18 }}>
          <h2>Earnings owed by Zippy and Paid history</h2>
          {(earnings.payoutJobs ?? []).map((job) => (
            <div className="card stack" key={job.id}>
              <div className="spread">
                <strong>{job.customerName}</strong>
                <span className="pill">{job.payoutState === "owed" ? "Owed by Zippy" : job.payoutState === "paid_out" ? "Paid" : "Upcoming"}</span>
              </div>
              <div className="muted">{when(job.scheduledAt)}{job.payoutPaidAt ? " · Paid " + when(job.payoutPaidAt) : ""}{job.payoutPaidAt && job.payoutMethod ? " · by " + ({ zelle: "Zelle", cashapp: "Cash App", other: "other method" } as Record<string, string>)[job.payoutMethod] : ""}{job.payoutPaidAt && job.payoutNote ? " · " + job.payoutNote : ""}</div>
              <div className="spread"><span>Job total</span><span>{money(job.totalCents + job.laborCoveredCents)}</span></div>
              <div className="spread"><span>User fee (25%)</span><span>{money(job.platformFeeCents)}</span></div>
              <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Everyone pays it, even the owner. Keeps Zippy running and funds bonuses and holiday pay for our mechanics and tow operators.</div>
              <PartsBreakdown parts={job.partsBreakdown} who="mechanic" />
              <div className="spread"><span>Your share</span><strong>{money(job.mechanicPayoutCents)}</strong></div>
            </div>
          ))}
        </section>
      ) : null}
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Incoming requests</h2>
        {incoming.length === 0 ? <EmptyState>No new requests right now.</EmptyState> : null}
        {incoming.map((job) => <JobCard key={job.id} job={job} href={`/mechanic/jobs/${job.id}`} />)}
      </section>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Active jobs</h2>
        {active.length === 0 ? <EmptyState>Nothing on the road yet.</EmptyState> : null}
        {active.map((job) => <JobCard key={job.id} job={job} href={`/mechanic/jobs/${job.id}`} />)}
      </section>
      <p style={{ marginTop: 16 }}><Link href="/mechanic/onboarding">Update profile</Link></p>
      <Link className="btn secondary block" href="/account">Account and deletion</Link>
      <AppNav items={[{ href: "/mechanic", label: "Jobs" }, { href: "/mechanic/onboarding", label: "Profile" }]} />
    </main>
  );
}
