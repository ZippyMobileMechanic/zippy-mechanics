import Link from "next/link";
import { STATUS_LABEL } from "@/lib/catalog";
import { money, when } from "@/lib/client";

export type JobSummary = {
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
};

export function JobCard({ job, href }: { job: JobSummary; href: string }) {
  return (
    <Link className="card stack" href={href}>
      <div className="spread">
        <strong>{job.vehicle_year} {job.vehicle_make} {job.vehicle_model}</strong>
        <span className="pill">{STATUS_LABEL[job.status] ?? job.status}</span>
      </div>
      <div className="muted">{job.location_label} · {when(job.scheduled_at)}</div>
      <div className="spread">
        <span>{job.mechanic_name ?? job.customer_name}</span>
        <strong>{money(job.quote_total_cents)}</strong>
      </div>
    </Link>
  );
}
