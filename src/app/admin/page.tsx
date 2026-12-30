"use client";

import { awaitingInPersonQuote } from "@/lib/in-person-quotes";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { PartnerApplications } from "@/components/PartnerApplications";
import { Brand } from "@/components/Brand";
import { OwnerStats } from "@/components/OwnerStats";
import { STATUS_LABEL } from "@/lib/catalog";
import { api, money, when } from "@/lib/client";
import { describeWindows } from "@/lib/sidejobs";
import { OwnerTestEmail } from "@/components/OwnerTestEmail";
import { OwnerGoogleReviews } from "@/components/OwnerGoogleReviews";
import { OwnerStaff } from "@/components/OwnerStaff";
import { SupportTickets } from "@/components/SupportTickets";
import { SponsorInquiries } from "@/components/SponsorInquiries";
import { AdminAdOrders } from "@/components/AdminAdOrders";
import { OwnerPayments, PayoutFields, type PayoutDraft } from "@/components/OwnerPayments";
import { AdminMerch } from "@/components/AdminMerch";
import { DiagnosisSummary, type DiagnosisSummaryView } from "@/components/DiagnosisSummary";
import { PartsBreakdown, type PartsBreakdownView } from "@/components/PartsBreakdown";

type Mechanic = {
  is_owner?: boolean;
  is_staff?: boolean;
  staff_active?: boolean;
  covers_all_illinois?: boolean;
  user_id: string;
  display_name: string;
  city: string;
  status: string;
  background_check_status: string;
  w9_status: string;
  email: string;
  rating_avg: string | number;
  phone?: string;
  is_dealership_tech?: boolean;
  dealership_employer?: string;
  dealership_city?: string;
  brands?: string;
  years_experience?: number;
  side_job_windows?: { evenings?: boolean; weekends?: boolean; daysOff?: string[]; dayOffStart?: string; dayOffEnd?: string } | null;
  has_own_tools?: boolean | null;
  has_own_vehicle?: boolean | null;
  certifications?: string[];
  skills?: string[];
  payout_percent?: number;
  payout_percent_override?: boolean;
  test_attempts?: number;
  test_best_score?: number | null;
  test_passed?: boolean | null;
  test_last_score?: number | null;
  agreement_signed_at?: string | null;
  agreement_signed_name?: string | null;
  agreement_email_status?: string | null;
  agreement_email_at?: string | null;
};

type PayoutJob = {
  payout_method?: string;
  payout_note?: string;
  id: string;
  customer_name: string;
  service_type: string;
  scheduled_at: string;
  status: string;
  payment_status: string;
  payment_provider: string;
  quote_total_cents: number;
  labor_covered_cents: number;
  platform_fee_cents: number;
  mechanic_payout_cents: number;
  payout_paid_at: string | null;
  payoutState: "owed" | "paid_out" | "upcoming";
  reward_kind?: string;
  reward_value_cents?: number;
  partsBreakdown?: PartsBreakdownView | null;
};

type PayoutMechanic = {
  mechanicId: string;
  mechanicName: string;
  owedCents: number;
  paidOutCents: number;
  upcomingCents: number;
  ownerFeeCents: number;
  jobs: PayoutJob[];
};

type Payouts = {
  dealershipHire?: { serviceFeeCents: number; activeHires: number; openHires: number; monthlyOwnerFeeCents: number; pendingMonthlyOwnerFeeCents: number };
  loyalty?: {
    pointsOutstanding: number;
    pointsEarned: number;
    pointsRedeemed: number;
    rewardsRedeemed: number;
    rewardsCancelled: number;
    rewardCostCents: number;
    rewardOwedCents: number;
    byReward: { kind: string; label: string; redeemed: number; completed: number; cancelled: number; costCents: number }[];
  };
  jobOwedCents?: number;
  jobPaidOutCents?: number;
  bonuses?: {
    launchDate: string;
    owedCents: number;
    paidCents: number;
    signOnOwedCents: number;
    signOnPaidCents: number;
    holidayOwedCents: number;
    holidayPaidCents: number;
    count: number;
    mechanics: {
      mechanicId: string;
      mechanicName: string;
      owedCents: number;
      paidCents: number;
      bonuses: { id: string; type: "sign_on" | "holiday"; label: string; holidayDate: string | null; amountCents: number; status: "owed" | "paid"; earnedAt: string; paidAt: string | null; lifetimeCompleted: number; recentCompleted: number }[];
    }[];
  };
  platformFeePercent: number;
  totalOwedCents: number;
  totalPaidOutCents: number;
  mechanics: PayoutMechanic[];
};

type Fleet = {
  user_id: string;
  company_name: string;
  contact_name: string;
  fleet_size: number;
  city: string;
  email: string;
  vehicles: number;
  jobs: number;
};

type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  created_at: string;
  joined_for_future: boolean;
  jobs: number;
};

type Insurer = {
  user_id: string;
  company_name: string;
  adjuster_name: string;
  phone: string;
  email: string;
  jobs: number;
};

type Job = {
  service_type?: string;
  service?: DiagnosisSummaryView | null;
  service_parts_cents?: number;
  is_key_programming?: boolean;
  is_towing?: boolean;
  is_in_person_quote?: boolean;
  in_person_quote_status?: string;
  key_need?: string;
  key_contact_email?: string;
  key_vin?: string;
  tow_dropoff?: string;
  tow_runs?: string;
  problem?: string;
  scanned_vin?: string;
  scanned_vin_year?: string;
  scanned_vin_make?: string;
  scanned_vin_model?: string;
  scanned_vin_trim?: string;
  scanned_vin_engine?: string;
  vin_scanned_at?: string | null;
  vin_entry_method?: string;
  vin_check_digit_ok?: boolean | null;
  vin_decoded?: boolean;
  vin_decode_source?: string;
  vin_mismatch?: boolean;
  vin_mismatch_note?: string;
  vehicle_year?: number;
  vehicle_make?: string;
  vehicle_model?: string;
  mechanic_id?: string | null;
  id: string;
  status: string;
  customer_name: string;
  mechanic_name: string | null;
  location_label: string;
  scheduled_at: string;
  quote_total_cents: number;
  platform_fee_cents: number;
  mechanic_payout_cents: number;
  payment_status: string;
  requester_kind: string;
  stock_number: string;
  dealership_name: string;
  fleet_company_name: string;
  is_emergency: boolean;
  roadside_type: string;
  contact_phone: string;
  is_inspection: boolean;
  claim_number: string;
  insurer_company_name: string;
  mechanic_payout_percent?: number | null;
  partsBreakdown?: PartsBreakdownView | null;
};

type DeskRole = "owner" | "admin" | "account_manager" | "sales_manager";
const DESK_LABEL: Record<DeskRole, string> = { owner: "Owner", admin: "Admin", account_manager: "Account Manager", sales_manager: "Sales Manager" };

type Dealership = { user_id: string; dealership_name: string; city: string; email: string; phone: string; jobs: number };

type AdminHire = {
  id: string;
  dealership_name: string;
  location: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  schedule: string;
  start_date: string | null;
  mechanics_needed: number;
  skills: string;
  pay_range: string;
  hourly_wage?: number | null;
  hours_per_week?: number | null;
  service_fee_cents?: number | null;
  notes: string;
  status: "new" | "contacted" | "matched" | "closed";
  created_at: string;
  account_email: string;
};

const HIRE_STATUSES: AdminHire["status"][] = ["new", "contacted", "matched", "closed"];
const HIRE_LABEL: Record<AdminHire["status"], string> = { new: "New", contacted: "Contacted", matched: "Matched", closed: "Closed" };


function tierText(mechanic: Mechanic): string {
  if (!mechanic.test_passed) return "No passing score yet";
  const score = mechanic.test_best_score ?? 0;
  if (score >= 100) return "Top tier · mechanic 75% / Zippy 25%";
  if (score >= 90) return "Tier 2 · mechanic 70% / Zippy 30%";
  return "Tier 3 · mechanic 65% / Zippy 35%";
}

function SkillsTestLine({ mechanic }: { mechanic: Mechanic }) {
  const attempts = mechanic.test_attempts ?? 0;
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="spread">
        <strong>ASE-style skills test</strong>
        <span className={"pill " + (mechanic.test_passed ? "mint" : "")}>
          {attempts === 0 ? "Not taken" : mechanic.test_passed ? "Passed " + mechanic.test_best_score + "%" : "Not passed · best " + (mechanic.test_best_score ?? 0) + "%"}
        </span>
      </div>
      <div className="muted">Attempts: {attempts}{attempts > 0 ? " · Last score: " + (mechanic.test_last_score ?? 0) + "%" : ""} · {tierText(mechanic)}</div>
      <div className="muted">Payout percent: {mechanic.payout_percent ?? 75}%{mechanic.payout_percent_override ? " (owner override)" : ""}</div>
    </div>
  );
}

function PayoutOverride({ mechanic, onSaved }: { mechanic: Mechanic; onSaved: () => Promise<void> }) {
  const [value, setValue] = useState(String(mechanic.payout_percent ?? 75));
  const [msg, setMsg] = useState("");
  async function save() {
    setMsg("");
    try {
      await api("/api/admin/mechanics/" + mechanic.user_id, { method: "POST", body: JSON.stringify({ action: "set_payout", payoutPercent: Number(value) }) });
      setMsg("Saved");
      await onSaved();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not save.");
    }
  }
  return (
    <div className="row" style={{ flexWrap: "wrap", alignItems: "flex-end" }}>
      <label style={{ flex: 1 }}>Override payout %<input value={value} onChange={(e) => setValue(e.target.value)} inputMode="numeric" /></label>
      <button type="button" className="btn secondary" onClick={() => void save()}>Save payout %</button>
      {msg ? <span className="muted">{msg}</span> : null}
    </div>
  );
}

function agreementEmailNote(m: Mechanic): string {
  if (!m.agreement_email_status) return "";
  const at = m.agreement_email_at ? " " + when(m.agreement_email_at) : "";
  if (m.agreement_email_status === "sent") return "Agreement email sent" + at + ".";
  if (m.agreement_email_status === "not_configured") return "Agreement email not sent" + at + " (email sending is not set up yet).";
  return "Agreement email failed" + at + ".";
}

/** Signed status of the Independent Contractor Agreement, with a Resend agreement button. */
function AgreementStatusLine({ mechanic, onChanged }: { mechanic: Mechanic; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function resend() {
    setBusy(true);
    setMsg("");
    try {
      const r = await api<{ email: { status: string } }>("/api/admin/mechanics/" + mechanic.user_id + "/agreement", { method: "POST", body: "{}" });
      setMsg(r.email.status === "sent" ? "Agreement email sent." : r.email.status === "not_configured" ? "Email sending is not set up yet, so no email went out. The contractor still sees the sign banner on their dashboard." : "The agreement email could not be sent.");
      await onChanged();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not resend the agreement.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack agreement-admin" data-agreement-status={mechanic.agreement_signed_at ? "signed" : "unsigned"}>
      <div className="row" style={{ flexWrap: "wrap", alignItems: "center" }}>
        <span className={"pill " + (mechanic.agreement_signed_at ? "mint" : "")}>
          {mechanic.agreement_signed_at ? "Agreement signed " + when(mechanic.agreement_signed_at) : "Agreement not signed"}
        </span>
        {mechanic.agreement_signed_name ? <span className="muted">Signed as {mechanic.agreement_signed_name}</span> : null}
        {!mechanic.agreement_signed_at ? (
          <button type="button" className="btn secondary" disabled={busy} onClick={() => void resend()}>{busy ? "Sending…" : "Resend agreement"}</button>
        ) : null}
      </div>
      {agreementEmailNote(mechanic) ? <div className="muted">{agreementEmailNote(mechanic)}</div> : null}
      {msg ? <div className="muted" role="status">{msg}</div> : null}
    </div>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [fleets, setFleets] = useState<Fleet[]>([]);
  const [insurers, setInsurers] = useState<Insurer[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [inspectionFee, setInspectionFee] = useState(14900);
  const [payouts, setPayouts] = useState<Payouts | null>(null);
  const [payoutBusy, setPayoutBusy] = useState("");
  const [payoutDrafts, setPayoutDrafts] = useState<Record<string, PayoutDraft>>({});
  const draftFor = (id: string): PayoutDraft => payoutDrafts[id] ?? { method: "zelle", paidDate: "", note: "" };
  const [error, setError] = useState("");
  const [hires, setHires] = useState<AdminHire[]>([]);
  const [hireBusy, setHireBusy] = useState("");
  const [deskRole, setDeskRole] = useState<DeskRole>("owner");
  const [areas, setAreas] = useState<string[] | null>(null);
  const [dealerships, setDealerships] = useState<Dealership[]>([]);
  const [assignPick, setAssignPick] = useState<Record<string, string>>({});
  const [ownerId, setOwnerId] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [ownerBusy, setOwnerBusy] = useState("");
  const [editCustomer, setEditCustomer] = useState<string>("");
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const can = (area: string) => areas !== null && areas.includes(area);

  async function load() {
    const me = await api<{ user: { role: string } | null }>("/api/me");
    if (!me.user || (me.user.role !== "admin" && me.user.role !== "staff")) {
      router.replace("/login");
      return;
    }
    const desk = await api<{ deskRole: DeskRole; areas: string[] }>("/api/admin/desk");
    setDeskRole(desk.deskRole);
    setAreas(desk.areas);
    const [data, payoutData] = await Promise.all([
      api<{ mechanics: Mechanic[]; fleets?: Fleet[]; insurers?: Insurer[]; dealerships?: Dealership[]; customers?: Customer[]; jobs: Job[]; ownerId?: string; workerId?: string }>("/api/admin/overview"),
      desk.areas.includes("finance") ? api<Payouts>("/api/admin/payouts") : Promise.resolve(null),
    ]);
    setOwnerId(data.ownerId ?? "");
    setWorkerId(data.workerId ?? "");
    setDealerships(data.dealerships ?? []);
    setMechanics(data.mechanics);
    setJobs(data.jobs);
    setFleets(data.fleets ?? []);
    setInsurers(data.insurers ?? []);
    setCustomers(data.customers ?? []);
    void api<{ inspectionPriceCents?: number }>("/api/payments/config").then((c) => { if (c.inspectionPriceCents) setInspectionFee(c.inspectionPriceCents); }).catch(() => undefined);
    setPayouts(payoutData);
    const hireData = desk.areas.includes("leads")
      ? await api<{ requests: AdminHire[] }>("/api/admin/hire-requests").catch(() => ({ requests: [] as AdminHire[] }))
      : { requests: [] as AdminHire[] };
    setHires(hireData.requests);
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load admin."));
  }, []);

  async function decide(id: string, action: "approve" | "reject" | "screen_clear" | "screen_review") {
    setError("");
    try {
      await api(`/api/admin/mechanics/${id}`, { method: "POST", body: JSON.stringify({ action }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the mechanic.");
    }
  }

  async function markPayout(jobId: string, undo = false) {
    setError("");
    setPayoutBusy(jobId);
    try {
      await api("/api/admin/payouts", { method: "POST", body: JSON.stringify({ jobId, undo, ...draftFor(jobId) }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the payout.");
    } finally {
      setPayoutBusy("");
    }
  }

  async function markBonus(bonusId: string, undo = false) {
    setError("");
    setPayoutBusy(bonusId);
    try {
      await api("/api/admin/payouts", { method: "POST", body: JSON.stringify({ bonusId, undo, ...draftFor(bonusId) }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the bonus.");
    } finally {
      setPayoutBusy("");
    }
  }

  async function setHireStatus(id: string, status: AdminHire["status"]) {
    setError("");
    setHireBusy(id);
    try {
      await api("/api/admin/hire-requests", { method: "POST", body: JSON.stringify({ id, status }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the hire request.");
    } finally {
      setHireBusy("");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  async function assignBooking(jobId: string) {
    const mechanicId = assignPick[jobId];
    if (!mechanicId) return;
    setError("");
    try {
      await api("/api/admin/bookings/" + jobId, { method: "POST", body: JSON.stringify({ action: "assign", mechanicId }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign the mechanic.");
    }
  }

  const isOwner = deskRole === "owner" && areas !== null && ownerId !== "";

  async function ownerJobAction(job: Job, action: string) {
    if (action === "take" && job.mechanic_id && !window.confirm("Take this job over from " + (job.mechanic_name ?? "the assigned mechanic") + "?")) return;
    if (action === "completed" && !window.confirm("Mark this job completed?")) return;
    setError("");
    setOwnerBusy(job.id);
    try {
      if (action === "take") {
        await api("/api/admin/bookings/" + job.id, { method: "POST", body: JSON.stringify({ action: "take", expectedMechanicId: job.mechanic_id ?? null }) });
      } else {
        await api("/api/jobs/" + job.id + "/action", { method: "POST", body: JSON.stringify({ action }) });
      }
      setAssignPick((p) => {
        const next = { ...p };
        delete next[job.id];
        return next;
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the job.");
    } finally {
      setOwnerBusy("");
    }
  }

  const canTake = areas !== null && workerId !== "";

  function ownerJobControls(job: Job) {
    if (!canTake) return null;
    const mine = job.mechanic_id === workerId;
    if (!mine) {
      if (job.status !== "requested" && job.status !== "accepted") return null;
      if (!isOwner && job.mechanic_id) return null;
      return (
        <div className="row" style={{ flexWrap: "wrap" }}>
          <button type="button" className="btn primary" disabled={ownerBusy !== ""} onClick={() => void ownerJobAction(job, "take")}>
            {ownerBusy === job.id ? "Saving…" : "Take this job myself"}
          </button>
        </div>
      );
    }
    const next: Record<string, { action: string; label: string }> = {
      requested: { action: "accepted", label: "Accept job" },
      accepted: { action: "en_route", label: "I'm on the way" },
      en_route: { action: "in_progress", label: "Start work" },
      in_progress: { action: "completed", label: "Mark completed" },
    };
    const step = next[job.status];
    const workable = ["accepted", "en_route", "in_progress", "completed"].includes(job.status);
    return (
      <div className="stack" data-owner-job>
        <div className="muted">You are working this job. The customer pays Zippy directly; no mechanic payout is owed.</div>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <a className="btn secondary" href={"/mechanic/jobs/" + job.id}>Open job and VIN scan</a>
          {workable && !job.is_inspection ? <a className="btn secondary" href={"/mechanic/jobs/" + job.id + "/service"}>Service mode</a> : null}
          {step && !(job.is_inspection && step.action === "completed") ? (
            <button type="button" className="btn primary" disabled={ownerBusy !== ""} onClick={() => void ownerJobAction(job, step.action)}>
              {ownerBusy === job.id ? "Saving…" : step.label}
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  async function cancelBooking(jobId: string) {
    if (!window.confirm("Cancel this booking request?")) return;
    setError("");
    try {
      await api("/api/admin/bookings/" + jobId, { method: "POST", body: JSON.stringify({ action: "cancel" }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the booking.");
    }
  }

  async function saveCustomer(id: string) {
    setError("");
    try {
      await api("/api/admin/customers/" + id, { method: "POST", body: JSON.stringify({ name: custName, phone: custPhone }) });
      setEditCustomer("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the customer.");
    }
  }

  const approvedMechanics = mechanics.filter((mechanic) => mechanic.status === "approved" && (!mechanic.is_staff || mechanic.staff_active));
  const pending = mechanics.filter((mechanic) => mechanic.status === "pending");

  const unassignedJobs = jobs.filter((job) => !job.mechanic_id && ["requested", "accepted"].includes(job.status));
  return (
    <main className="shell wide">
      <header className="topbar">
        <Brand href="/admin" />
        <button className="btn ghost" onClick={() => void logout()}>Log out</button>
      </header>
      <h1>{deskRole === "owner" ? "Owner desk" : DESK_LABEL[deskRole] + " desk"}</h1>
      <p className="muted">{deskRole === "owner" ? "Michael’s admin view for Zippy Mechanics. Approve contractors, watch jobs, and pay mechanics their share." : "Signed in as " + DESK_LABEL[deskRole] + ". You see only the areas your role can use."}</p>
      {error ? <div className="error">{error}</div> : null}
      {deskRole === "owner" && areas !== null ? (
        <div style={{ margin: "12px 0" }}>
          <a href="/admin/engagement" className="btn ghost" style={{ display: "inline-flex", background: "#0d0d0d", color: "#f5c542", border: "1px solid #d4af37" }}>
            AI help &amp; app download stats
          </a>
        </div>
      ) : null}
      {deskRole === "owner" && areas !== null ? <OwnerTestEmail /> : null}
      {deskRole === "owner" && areas !== null ? <OwnerGoogleReviews /> : null}

      {can("staff") ? <OwnerStaff /> : null}

      {can("stats") ? <OwnerStats isOwner={deskRole === "owner"} /> : null}

      {can("support") ? <SupportTickets /> : null}

      {can("support") ? <SponsorInquiries /> : null}

      {can("support") ? <AdminAdOrders /> : null}

      {can("mechanics") ? <>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Pending applications</h2>
        {pending.length === 0 ? <EmptyState>No applications waiting.</EmptyState> : null}
        {pending.map((mechanic) => (
          <div className="card stack" key={mechanic.user_id}>
            <div className="spread">
              <strong>{mechanic.display_name}</strong>
              <span className="pill">{mechanic.city}</span>
            </div>
            <div className="muted">{mechanic.email}</div>
            {mechanic.is_dealership_tech ? (
              <div className="stack">
                <div><span className="pill ink">Dealership tech – side jobs</span></div>
                <div className="muted">Works at {mechanic.dealership_employer} ({mechanic.dealership_city}) · {mechanic.years_experience} years · Brands: {mechanic.brands}</div>
                <div className="muted">Phone: {mechanic.phone || "—"} · Certifications: {(mechanic.certifications ?? []).join(", ") || "none listed"}</div>
                <div className="muted">Specialties: {(mechanic.skills ?? []).join(", ")}</div>
                <div className="muted">Side-job windows: {describeWindows(mechanic.side_job_windows)}</div>
                <div className="muted">Own tools: {mechanic.has_own_tools ? "yes" : "no"} · Own vehicle: {mechanic.has_own_vehicle ? "yes" : "no"}</div>
              </div>
            ) : null}
            <SkillsTestLine mechanic={mechanic} />
            <div className="muted">W-9: {mechanic.is_dealership_tech && mechanic.w9_status === "not_started" ? "not collected in side-job application" : mechanic.w9_status} · Background: {mechanic.background_check_status}</div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              {mechanic.background_check_status !== "clear" ? (
                <button className="btn secondary" onClick={() => void decide(mechanic.user_id, "screen_clear")}>Mark screening clear</button>
              ) : null}
              <button className="btn mint" disabled={!mechanic.test_passed} title={mechanic.test_passed ? "" : "Needs a passing skills test score (80% or higher)"} onClick={() => void decide(mechanic.user_id, "approve")}>
                {mechanic.test_passed ? "Approve" : "Approve (needs passing test)"}
              </button>
              <button className="btn danger" onClick={() => void decide(mechanic.user_id, "reject")}>Reject</button>
            </div>
          </div>
        ))}
      </section>
      </> : null}

      {can("mechanics") ? <PartnerApplications /> : null}

      {can("mechanics") ? <>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Mechanics</h2>
        {mechanics.filter((mechanic) => mechanic.status !== "draft").map((mechanic) => (
          <div className="card stack" key={mechanic.user_id}>
            <div className="spread">
              <div>
                <strong>{mechanic.display_name}</strong>
                <div className="muted">{mechanic.is_owner ? "Owner · All Illinois" : mechanic.is_staff ? "Zippy staff" : mechanic.city || "No home base yet"} · {mechanic.status}</div>
              </div>
              <span className="stars">{Number(mechanic.rating_avg).toFixed(1)}</span>
            </div>
            {mechanic.is_owner || mechanic.is_staff ? (
              <div className="muted">{mechanic.is_staff ? (mechanic.staff_active ? "Active Zippy staff. Assign an open job from the Assign mechanic box." : "Inactive Zippy staff. No new jobs can be assigned.") : "Offer every service in every Illinois town. Assign any open job to the owner from the Assign mechanic box."} No mechanic payout is owed on these jobs.</div>
            ) : <>
              <SkillsTestLine mechanic={mechanic} />
              {can("finance") ? <PayoutOverride mechanic={mechanic} onSaved={load} /> : null}
              {mechanic.status === "approved" ? <AgreementStatusLine mechanic={mechanic} onChanged={load} /> : null}
            </>}
          </div>
        ))}
      </section>
      </> : null}

      {can("customers") ? <>
      <section className="stack" style={{ marginTop: 18 }} id="customers">
        <h2>Customers</h2>
        {deskRole === "owner" && areas !== null ? <p className="muted">
          {customers.length} customer account{customers.length === 1 ? "" : "s"} · {customers.filter((c) => c.joined_for_future).length} joined for free for future service
        </p> : null}
        {customers.length === 0 ? <EmptyState>No customer accounts yet.</EmptyState> : null}
        {customers.map((customer) => (
          <div className="card spread" key={customer.id}>
            <div>
              <strong>{customer.name}</strong>
              <div className="muted">{customer.email} · {customer.phone || "no phone"}{deskRole === "owner" && areas !== null ? <> · Joined {when(customer.created_at)}</> : null}</div>
              <div className="muted">{customer.jobs} job{customer.jobs === 1 ? "" : "s"}</div>
            </div>
            {deskRole === "owner" && areas !== null && customer.joined_for_future ? <span className="pill">Joined for free · future service</span> : null}
            {can("customers_edit") && editCustomer !== customer.id ? (
              <button type="button" className="btn secondary" onClick={() => { setEditCustomer(customer.id); setCustName(customer.name); setCustPhone(customer.phone || ""); }}>Edit</button>
            ) : null}
            {editCustomer === customer.id ? (
              <div className="stack" style={{ width: "100%" }}>
                <label>Name<input value={custName} onChange={(e) => setCustName(e.target.value)} /></label>
                <label>Phone<input value={custPhone} onChange={(e) => setCustPhone(e.target.value)} type="tel" /></label>
                <div className="row" style={{ flexWrap: "wrap" }}>
                  <button type="button" className="btn mint" onClick={() => void saveCustomer(customer.id)}>Save</button>
                  <button type="button" className="btn ghost" onClick={() => setEditCustomer("")}>Cancel</button>
                </div>
              </div>
            ) : null}
          </div>
        ))}
      </section>
      </> : null}

      {can("business") ? <>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Dealerships</h2>
        {dealerships.length === 0 ? <EmptyState>No dealership accounts yet.</EmptyState> : null}
        {dealerships.map((d) => (
          <div className="card spread" key={d.user_id}>
            <div>
              <strong>{d.dealership_name}</strong>
              <div className="muted">{d.email} · {d.phone || "no phone"} · {d.city}</div>
              <div className="muted">{d.jobs} job{d.jobs === 1 ? "" : "s"}</div>
            </div>
          </div>
        ))}
      </section>

      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Fleet owners</h2>
        {fleets.length === 0 ? <EmptyState>No fleet accounts yet.</EmptyState> : null}
        {fleets.map((fleet) => (
          <div className="card spread" key={fleet.user_id}>
            <div>
              <strong>{fleet.company_name}</strong>
              <div className="muted">{fleet.contact_name} · {fleet.email} · {fleet.city}</div>
              <div className="muted">Fleet size {fleet.fleet_size} · {fleet.vehicles} vehicle{fleet.vehicles === 1 ? "" : "s"} on file · {fleet.jobs} job{fleet.jobs === 1 ? "" : "s"}</div>
            </div>
          </div>
        ))}
      </section>
      </> : null}

      {can("business") ? <>
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Insurance companies</h2>
        <p className="muted">Claim photo inspections are a flat {money(inspectionFee)} each.</p>
        {insurers.length === 0 ? <EmptyState>No insurance accounts yet.</EmptyState> : null}
        {insurers.map((insurer) => (
          <div className="card spread" key={insurer.user_id}>
            <div>
              <strong>{insurer.company_name}</strong>
              <div className="muted">{insurer.adjuster_name} · {insurer.email} · {insurer.phone || "no phone"}</div>
            </div>
            <span className="pill">{insurer.jobs} inspection{insurer.jobs === 1 ? "" : "s"}</span>
          </div>
        ))}
      </section>
      </> : null}

      {can("leads") ? <>
      <section className="stack" style={{ marginTop: 18 }} id="hire-requests">
        <h2>Full-time hire requests</h2>
        <p className="muted">Dealerships hiring full-time technicians: $1,000/month Zippy service fee (your user fee) plus at least $50/hour per technician, minimum 2 technicians. Mark a request Matched once the technicians are placed; matched requests count toward your monthly dealership service fees in Payouts.</p>
        {hires.length === 0 ? <EmptyState>No full-time hire requests yet.</EmptyState> : null}
        {hires.map((hire) => (
          <div className="card stack" key={hire.id}>
            <div className="spread">
              <strong>{hire.dealership_name}</strong>
              <span className={"pill " + (hire.status === "matched" ? "mint" : "")}>{HIRE_LABEL[hire.status]}</span>
            </div>
            <div className="muted">{hire.location}</div>
            <div className="muted">Contact: {hire.contact_name}{[hire.contact_email, hire.contact_phone].filter(Boolean).map((v) => " · " + v).join("")}</div>
            <div className="muted">Account: {hire.account_email}</div>
            <div className="muted">Technicians needed: {hire.mechanics_needed}</div>
            <div className="muted">
              Zippy service fee: ${((hire.service_fee_cents ?? 100000) / 100).toLocaleString("en-US")}/month
              {hire.hourly_wage ? ` · Wage: $${Number(hire.hourly_wage).toFixed(2)}/hour per technician` : ""}
              {hire.hours_per_week ? ` · ${Number(hire.hours_per_week)} hrs/week` : ""}
            </div>
            <div className="muted">Schedule: {hire.schedule}</div>
            {hire.start_date ? <div className="muted">Start date: {hire.start_date}</div> : null}
            {hire.skills ? <div className="muted">Skills and certifications: {hire.skills}</div> : null}
            {hire.pay_range ? <div className="muted">Pay offered: {hire.pay_range}</div> : null}
            {hire.notes ? <div className="muted">Notes: {hire.notes}</div> : null}
            <div className="muted">Sent {when(hire.created_at)}</div>
            <label>Status
              <select value={hire.status} disabled={hireBusy === hire.id} onChange={(e) => void setHireStatus(hire.id, e.target.value as AdminHire["status"])}>
                {HIRE_STATUSES.map((status) => <option key={status} value={status}>{HIRE_LABEL[status]}</option>)}
              </select>
            </label>
          </div>
        ))}
      </section>
      </> : null}
      {can("finance") ? <>
      <OwnerPayments onChange={() => void load().catch(() => undefined)} />
      <AdminMerch />
      <section className="stack" style={{ marginTop: 18 }} id="payouts">
        <h2>Mechanic payouts owed</h2>
        <p className="muted">
          Every payment from customers, dealerships, fleets and insurance companies goes to Zippy (Zelle{" "}
          zippymobilemechanicowner@gmail.com, Cash App $ZippyMechanics, or card). Mechanics never collect payment.
          You pay each mechanic their share: 75% of labor, travel and flat fees at a 100% skills test score, 70% at 90–99%,
          and 65% at 80–89%. Zippy buys the parts after the customer pays. Mechanics never pay for parts, and parts cost is not deducted from their pay. Mechanics also get their tier share of Service mode parts markup. Completed jobs with a confirmed payment are listed here until you mark them paid,
          with the method, date and a note.
        </p>
        {payouts ? (
          <div className="card stack">
            <div className="spread"><strong>Total owed to mechanics</strong><strong>{money(payouts.totalOwedCents)}</strong></div>
            <div className="spread"><span>Already paid out</span><span>{money(payouts.totalPaidOutCents)}</span></div>
            {payouts.bonuses ? (
              <div className="muted">
                Includes mechanic bonuses (a Zippy cost): owed {money(payouts.bonuses.owedCents)}, paid {money(payouts.bonuses.paidCents)}.
                Job payouts only: owed {money(payouts.jobOwedCents ?? 0)}, paid out {money(payouts.jobPaidOutCents ?? 0)}.
              </div>
            ) : null}
          </div>
        ) : null}
        {payouts?.bonuses ? (
          <div className="card stack" id="admin-bonuses">
            <strong>Mechanic bonuses (sign-on and holiday)</strong>
            <div className="spread"><span>Bonuses owed to mechanics</span><strong>{money(payouts.bonuses.owedCents)}</strong></div>
            <div className="spread"><span>Bonuses paid</span><strong>{money(payouts.bonuses.paidCents)}</strong></div>
            <div className="muted">
              Sign-on ($1,000 after 100 completed work orders): owed {money(payouts.bonuses.signOnOwedCents)}, paid {money(payouts.bonuses.signOnPaidCents)}.
              Holiday ($100 per federal holiday): owed {money(payouts.bonuses.holidayOwedCents)}, paid {money(payouts.bonuses.holidayPaidCents)}.
              Bonuses are a Zippy cost and are included in the payout totals above. Program started {payouts.bonuses.launchDate}; earlier holidays are not backfilled.
            </div>
            {payouts.bonuses.mechanics.length === 0 ? <div className="muted">No mechanic bonuses earned yet.</div> : null}
            {payouts.bonuses.mechanics.map((m) => (
              <div className="stack" key={m.mechanicId} style={{ borderTop: "1px solid rgba(212, 175, 55, 0.3)", paddingTop: 8 }}>
                <div className="spread">
                  <strong>{m.mechanicName}</strong>
                  <span className="pill">Bonus owed {money(m.owedCents)}</span>
                </div>
                <div className="muted">Bonuses paid {money(m.paidCents)}</div>
                {m.bonuses.map((b) => (
                  <div className="stack" key={b.id}>
                    <div className="spread">
                      <span>{b.label}{b.holidayDate ? " · " + b.holidayDate : ""} · {money(b.amountCents)}</span>
                      <span className="pill">{b.status === "paid" ? "Paid" : "Owed"}</span>
                    </div>
                    <div className="muted">
                      Earned {when(b.earnedAt)} · lifetime completed jobs at award {b.lifetimeCompleted}
                      {b.type === "holiday" ? ` · completed in the 30 days before: ${b.recentCompleted}` : ""}
                      {b.paidAt ? ` · Paid ${when(b.paidAt)}` : ""}
                    </div>
                    {b.status === "owed" ? (
                      <>
                      <PayoutFields id={b.id} value={draftFor(b.id)} onChange={(next) => setPayoutDrafts((d) => ({ ...d, [b.id]: next }))} />
                      <button className="btn mint" disabled={payoutBusy === b.id} onClick={() => void markBonus(b.id)}>
                        {payoutBusy === b.id ? "Saving…" : `Mark bonus paid ${money(b.amountCents)}`}
                      </button>
                      </>
                    ) : (
                      <button className="btn ghost" disabled={payoutBusy === b.id} onClick={() => void markBonus(b.id, true)}>Undo bonus paid</button>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : null}
        {payouts?.dealershipHire ? (
          <div className="card stack">
            <div className="spread">
              <strong>Dealership full-time hire service fees (owner)</strong>
              <strong>{money(payouts.dealershipHire.monthlyOwnerFeeCents)}/month</strong>
            </div>
            <div className="muted">
              {money(payouts.dealershipHire.serviceFeeCents)}/month per matched hire request · {payouts.dealershipHire.activeHires} matched
              · {payouts.dealershipHire.openHires} open (new or contacted), {money(payouts.dealershipHire.pendingMonthlyOwnerFeeCents)}/month if matched.
              Technician wages are paid to the technicians with no Zippy percentage.
            </div>
          </div>
        ) : null}
        {payouts?.loyalty ? (
          <div className="card stack" id="admin-loyalty">
            <strong>Zippy Rewards (customers only)</strong>
            <div className="spread"><span>Total points outstanding</span><strong>{payouts.loyalty.pointsOutstanding.toLocaleString("en-US")}</strong></div>
            <div className="spread"><span>Rewards redeemed</span><strong>{payouts.loyalty.rewardsRedeemed}</strong></div>
            <div className="muted">
              {payouts.loyalty.byReward.map((r) => `${r.label}: ${r.redeemed} (${r.completed} completed)`).join(" · ")}
              {payouts.loyalty.rewardsCancelled ? ` · ${payouts.loyalty.rewardsCancelled} cancelled (points returned)` : ""}
            </div>
            <div className="spread"><span>Zippy-funded reward cost (mechanic payouts on reward visits)</span><strong>{money(payouts.loyalty.rewardCostCents)}</strong></div>
            <div className="muted">
              Customers pay $0 on reward visits. Each reward visit keeps the mechanic&apos;s normal payout, which Zippy funds; it is included in the amount owed to that mechanic above. Still owed on completed reward visits: {money(payouts.loyalty.rewardOwedCents)}.
              Points earned so far: {payouts.loyalty.pointsEarned.toLocaleString("en-US")} · points spent on rewards: {payouts.loyalty.pointsRedeemed.toLocaleString("en-US")}.
            </div>
          </div>
        ) : null}
        {payouts && payouts.mechanics.length === 0 ? <EmptyState>No confirmed-paid jobs yet.</EmptyState> : null}
        {payouts?.mechanics.map((mechanic) => (
          <div className="card stack" key={mechanic.mechanicId}>
            <div className="spread">
              <strong>{mechanic.mechanicName}</strong>
              <span className="pill">Owed {money(mechanic.owedCents)}</span>
            </div>
            <div className="muted">
              Paid out {money(mechanic.paidOutCents)} · Upcoming (not completed) {money(mechanic.upcomingCents)} · User fees (25%) on completed jobs {money(mechanic.ownerFeeCents)}
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
            </div>
            {mechanic.jobs.map((job) => (
              <div className="stack" key={job.id} style={{ borderTop: "1px solid rgba(212, 175, 55, 0.3)", paddingTop: 8 }}>
                <div className="spread">
                  <span>{job.customer_name} · {when(job.scheduled_at)}</span>
                  <span className="pill">{(mechanic.mechanicId === ownerId || mechanics.some((m) => m.is_staff && m.user_id === mechanic.mechanicId)) ? "No payout owed" : job.payoutState === "owed" ? "Owed" : job.payoutState === "paid_out" ? "Paid out" : "Upcoming"}</span>
                </div>
                <div className="muted">
                  {STATUS_LABEL[job.status] ?? job.status} · {job.payment_status.replaceAll("_", " ")}
                </div>
                {job.reward_kind ? (
                  <div className="notice">Zippy Rewards visit ({job.reward_kind === "oil_change" ? "free oil change" : "free multi-point inspection"}). Customer paid $0. Normal price {money(job.reward_value_cents ?? 0)}; Zippy funds the mechanic payout below.</div>
                ) : null}
                <div className="spread"><span>Job total</span><span>{awaitingInPersonQuote(job) ? "Quote in person" : money(job.quote_total_cents + job.labor_covered_cents)}</span></div>
                {job.labor_covered_cents ? (
                  <div className="muted">Customer paid {money(job.quote_total_cents)}; {money(job.labor_covered_cents)} of labor was covered by the former monthly plan.</div>
                ) : null}
                <PartsBreakdown parts={job.partsBreakdown} who="owner" />
                <div className="spread"><span>User fee (25% of labor + markup)</span><span>{money(job.platform_fee_cents)}</span></div>
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
                <div className="spread"><span>{(mechanic.mechanicId === ownerId || mechanics.some((m) => m.is_staff && m.user_id === mechanic.mechanicId)) ? "Worked by owner or Zippy staff — no mechanic payout" : "Owed to mechanic"}</span><strong>{money(job.mechanic_payout_cents)}</strong></div>
                {job.payoutState === "owed" && !(mechanic.mechanicId === ownerId || mechanics.some((m) => m.is_staff && m.user_id === mechanic.mechanicId)) ? (
                  <>
                  <PayoutFields id={job.id} value={draftFor(job.id)} onChange={(next) => setPayoutDrafts((d) => ({ ...d, [job.id]: next }))} />
                  <button className="btn mint" disabled={payoutBusy === job.id} onClick={() => void markPayout(job.id)}>
                    {payoutBusy === job.id ? "Saving…" : `Mark paid ${money(job.mechanic_payout_cents)}`}
                  </button>
                  </>
                ) : null}
                {job.payoutState === "paid_out" ? (
                  <div className="spread">
                    <span className="muted">Paid {job.payout_paid_at ? when(job.payout_paid_at) : ""}{job.payout_method ? " by " + ({ zelle: "Zelle", cashapp: "Cash App", other: "other method" } as Record<string, string>)[job.payout_method] : ""}{job.payout_note ? " · " + job.payout_note : ""}</span>
                    <button className="btn ghost" disabled={payoutBusy === job.id} onClick={() => void markPayout(job.id, true)}>Undo</button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ))}
      </section>
      </> : null}

      {(can("bookings") || canTake) ? <>
      <section className="stack" style={{ marginTop: 18 }} id="unassigned-jobs">
        <h2>Unassigned — needs a mechanic ({unassignedJobs.length})</h2>
        <p className="muted">Requests with no mechanic yet, including places no approved mechanic covers. Zippy assigns a mechanic here{can("bookings_edit") ? " with the Assign mechanic box on each job below" : ""}.</p>
        {unassignedJobs.length === 0 ? <div className="muted">Every open job has a mechanic.</div> : null}
        {unassignedJobs.map((job) => (
          <div className="card stack" key={"unassigned-" + job.id} style={{ border: "1px solid var(--gold, #d4af37)" }}>
            <div className="spread">
              <strong>{job.requester_kind === "dealership" ? job.dealership_name || job.customer_name : job.requester_kind === "fleet" ? job.fleet_company_name || job.customer_name : job.requester_kind === "insurer" ? job.insurer_company_name || job.customer_name : job.customer_name}</strong>
              <span className="pill emergency">Unassigned — needs a mechanic</span>
            </div>
            <div className="muted">
              {job.is_emergency ? <span className="pill emergency">Emergency roadside </span> : null}
              {job.is_inspection ? <span className="pill ink">Insurance inspection </span> : null}
              {job.service_type ? job.service_type.replaceAll("_", " ") + " · " : ""}
              {job.vehicle_year ? job.vehicle_year + " " : ""}{job.vehicle_make ?? ""} {job.vehicle_model ?? ""} · {job.location_label} · {when(job.scheduled_at)}
              {job.contact_phone ? " · Phone " + job.contact_phone : ""}
            </div>
            <div className="muted">{STATUS_LABEL[job.status] ?? job.status} · Payment: {job.payment_status.replaceAll("_", " ")}</div>
            {ownerJobControls(job)}
            {can("bookings_edit") ? (
              <div className="row" style={{ flexWrap: "wrap", alignItems: "flex-end" }}>
                <label style={{ flex: 1 }}>Assign mechanic
                  <select value={assignPick[job.id] ?? ""} onChange={(e) => setAssignPick((p) => ({ ...p, [job.id]: e.target.value }))}>
                    <option value="">Choose an approved mechanic</option>
                    {approvedMechanics.map((m) => <option key={m.user_id} value={m.user_id}>{m.is_owner ? m.display_name + (isOwner ? " (me — owner)" : " (owner)") + " — all Illinois, all services" : m.is_staff ? m.display_name + (m.user_id === workerId ? " (me — Zippy staff)" : " (Zippy staff)") : m.display_name}</option>)}
                  </select>
                </label>
                <button type="button" className="btn secondary" onClick={() => void assignBooking(job.id)}>Assign</button>
              </div>
            ) : null}
          </div>
        ))}
      </section>
      {canTake && jobs.some((job) => job.mechanic_id === workerId && !["cancelled", "declined"].includes(job.status)) ? (
        <section className="stack" style={{ marginTop: 18 }} id="owner-jobs">
          <h2>My jobs ({jobs.filter((job) => job.mechanic_id === workerId && ["requested", "accepted", "en_route", "in_progress"].includes(job.status)).length} active)</h2>
          {jobs.filter((job) => job.mechanic_id === workerId && ["requested", "accepted", "en_route", "in_progress"].includes(job.status)).map((job) => (
            <div className="card stack" key={"owner-" + job.id}>
              <div className="spread">
                <strong>{job.requester_kind === "dealership" ? job.dealership_name || job.customer_name : job.requester_kind === "fleet" ? job.fleet_company_name || job.customer_name : job.requester_kind === "insurer" ? job.insurer_company_name || job.customer_name : job.customer_name}</strong>
                <span className="pill">{STATUS_LABEL[job.status] ?? job.status}</span>
              </div>
              <div className="muted">{job.service_type ? job.service_type.replaceAll("_", " ") + " · " : ""}{job.location_label} · {when(job.scheduled_at)}</div>
              <div className="muted">Payment: {job.payment_status.replaceAll("_", " ")}</div>
              {ownerJobControls(job)}
            </div>
          ))}
          {!jobs.some((job) => job.mechanic_id === workerId && ["requested", "accepted", "en_route", "in_progress"].includes(job.status)) ? <div className="muted">No active jobs. Completed jobs are in the Jobs list below.</div> : null}
        </section>
      ) : null}
      <section className="stack" style={{ marginTop: 18 }}>
        <h2>Jobs</h2>
        {jobs.map((job) => (
          <div className="card stack" key={job.id}>
            <div className="spread">
              <strong>{job.requester_kind === "dealership" ? job.dealership_name || job.customer_name : job.requester_kind === "fleet" ? job.fleet_company_name || job.customer_name : job.requester_kind === "insurer" ? job.insurer_company_name || job.customer_name : job.customer_name}</strong>
              <span className="pill">{STATUS_LABEL[job.status] ?? job.status}</span>
            </div>
            <div className="muted">
              {job.is_emergency ? <span className="pill emergency">Emergency roadside </span> : null}
              {job.is_inspection ? <span className="pill ink">Insurance inspection </span> : null}
              {job.is_key_programming ? <span className="pill">Key Programming · Quote on request </span> : null}
              {job.is_towing ? <span className="pill">Towing · Quote on request </span> : null}
              {job.requester_kind === "dealership" ? `Dealership · Stock ${job.stock_number} · ` : ""}
              {job.requester_kind === "fleet" ? `Fleet${job.stock_number ? ` · Unit ${job.stock_number}` : ""} · ` : ""}
              {job.is_inspection ? `Claim ${job.claim_number} · ` : ""}
              {job.contact_phone ? `Phone ${job.contact_phone} · ` : ""}
              {!job.mechanic_id && ["requested", "accepted"].includes(job.status) ? <span className="pill emergency">Unassigned — needs a mechanic </span> : null}
              {job.mechanic_name ?? "Unassigned"} · {job.location_label} · {when(job.scheduled_at)}
            </div>
            {job.scanned_vin ? (
              <div className={`notice ${job.vin_mismatch ? "vin-mismatch" : "vin-ok"}`}>
                <strong>VIN scanned on site: {job.scanned_vin}</strong>
                {job.vin_decoded === false ? (
                  <div>
                    {[job.scanned_vin_year, job.scanned_vin_make].filter(Boolean).length ? <div>Vehicle: {[job.scanned_vin_year, job.scanned_vin_make].filter(Boolean).join(" ")} (from VIN) · model pending</div> : null}
                    <div className="muted">Vehicle details pending, VIN lookup service unavailable. We&apos;ll fill these in automatically.</div>
                  </div>
                ) : (
                  <div>Vehicle: {[job.scanned_vin_year, job.scanned_vin_make, job.scanned_vin_model, job.scanned_vin_trim].filter(Boolean).join(" ") || "not decoded"}{job.scanned_vin_engine ? ` · ${job.scanned_vin_engine}` : ""}</div>
                )}
                <div className="muted">
                  Booked: {job.vehicle_year} {job.vehicle_make} {job.vehicle_model}
                  {job.vin_scanned_at ? ` · ${when(job.vin_scanned_at)}` : ""}
                  {job.vin_entry_method === "manual" ? " · entered manually (barcode unreadable)" : " · scanned from barcode"}
                  {job.vin_check_digit_ok === false ? " · check digit warning" : ""}
                </div>
                {job.vin_mismatch ? <div className="vin-mismatch-text"><strong>⚠ Vehicle mismatch:</strong> {job.vin_mismatch_note}</div> : null}
              </div>
            ) : null}
            {job.is_key_programming || job.is_towing ? (
              <div className="muted" data-specialty-details>
                {job.problem}
                {job.key_contact_email ? " · Email " + job.key_contact_email : ""}
                {job.key_vin ? " · VIN " + job.key_vin : ""}
              </div>
            ) : null}
            {job.service ? <DiagnosisSummary summary={job.service} audience="owner" /> : null}
            {deskRole === "owner" ? <PartsBreakdown parts={job.partsBreakdown} who="owner" /> : null}
            <div className="muted">Payment: {job.payment_status.replaceAll("_", " ")}</div>
            <div className="spread">
              <span>Total {awaitingInPersonQuote(job) ? "Quote in person" : money(job.quote_total_cents)}</span>
              {deskRole === "owner" ? <span className="muted">User fee (25%) {money(job.platform_fee_cents)} · Mechanic {money(job.mechanic_payout_cents)}{job.mechanic_payout_percent ? " (" + job.mechanic_payout_percent + "% tier)" : ""}</span> : null}
          <div className="muted" data-user-fee-note style={{ fontSize: "0.75rem", lineHeight: 1.3 }}>Keeps Zippy up and running.</div>
            </div>
            {ownerJobControls(job)}
            {can("bookings_edit") && (job.status === "requested" || job.status === "accepted") ? (
              <div className="row" style={{ flexWrap: "wrap", alignItems: "flex-end" }}>
                <label style={{ flex: 1 }}>Assign mechanic
                  <select value={assignPick[job.id] ?? job.mechanic_id ?? ""} onChange={(e) => setAssignPick((p) => ({ ...p, [job.id]: e.target.value }))}>
                    <option value="">Choose an approved mechanic</option>
                    {approvedMechanics.map((m) => <option key={m.user_id} value={m.user_id}>{m.is_owner ? m.display_name + (isOwner ? " (me — owner)" : " (owner)") + " — all Illinois, all services" : m.is_staff ? m.display_name + (m.user_id === workerId ? " (me — Zippy staff)" : " (Zippy staff)") : m.display_name}</option>)}
                  </select>
                </label>
                <button type="button" className="btn secondary" onClick={() => void assignBooking(job.id)}>Assign</button>
                {job.status === "requested" ? <button type="button" className="btn ghost" onClick={() => void cancelBooking(job.id)}>Cancel booking</button> : null}
              </div>
            ) : null}
          </div>
        ))}
      </section>
      </> : null}
    </main>
  );
}
