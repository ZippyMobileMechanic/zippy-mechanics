import { awaitingInPersonQuote } from "@/lib/in-person-quotes";
import Link from "next/link";
import { STATUS_LABEL } from "@/lib/catalog";
import { money, when } from "@/lib/client";

export type JobSummary = {
  is_in_person_quote?: boolean;
  in_person_quote_status?: string;
  in_person_quote_note?: string;
  in_person_quote_revision?: number;
  quote_labor_cents?: number;
  quote_travel_cents?: number;
  id: string;
  status: string;
  service_type: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  location_label: string;
  scheduled_at: string;
  quote_total_cents: number;
  mechanic_name: string | null;
  customer_name: string;
  payment_status?: string;
  requester_kind?: string;
  stock_number?: string;
  dealership_name?: string;
  fleet_company_name?: string;
  is_emergency?: boolean;
  is_inspection?: boolean;
  claim_number?: string;
  insurer_company_name?: string;
};

export function JobCard({ job, href }: { job: JobSummary; href: string }) {
  return (
    <Link className="card stack" href={href}>
      <div className="spread">
        <strong>{job.vehicle_year} {job.vehicle_make} {job.vehicle_model}</strong>
        <span className="pill">{STATUS_LABEL[job.status] ?? job.status}</span>
      </div>
      <div className="muted">{job.location_label} · {when(job.scheduled_at)}</div>
      {job.is_emergency ? <div><span className="pill emergency">Emergency roadside</span></div> : null}
      {job.is_inspection ? <div><span className="pill ink">Insurance photo inspection</span> <span className="muted">{job.insurer_company_name}{job.claim_number ? " · Claim " + job.claim_number : ""}</span></div> : null}
      {job.requester_kind === "fleet" ? (
        <div className="muted">{job.fleet_company_name || "Fleet"}{job.stock_number ? ` · Unit ${job.stock_number}` : ""}</div>
      ) : null}
      {job.requester_kind === "dealership" ? (
        <div className="muted">{job.dealership_name || "Dealership"}{job.stock_number ? ` · Stock ${job.stock_number}` : ""}</div>
      ) : null}
      <div className="spread">
        <span>{job.mechanic_name ?? job.customer_name}</span>
        <strong>{awaitingInPersonQuote(job) ? "Quote in person" : money(job.quote_total_cents)}</strong>
      </div>
      {job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment" ? <div className="muted">{job.is_in_person_quote ? (job.in_person_quote_status === "approved" ? "Approved quote waiting for payment" : job.in_person_quote_status === "sent" ? "Final quote waiting for approval" : "In-person quote visit · no upfront payment") : "Payment needed before the mechanic is notified"}</div> : null}
    </Link>
  );
}
