import { SERVICE_BY_ID, type ServiceId } from "./catalog";

export const IN_PERSON_QUOTE_LABEL = "Quote in person";

export type InPersonFields = {
  is_in_person_quote?: boolean;
  in_person_quote_status?: string;
  in_person_quote_note?: string;
  in_person_quote_revision?: number;
  quote_labor_cents?: number;
  quote_travel_cents?: number;
  status?: string;
  payment_status?: string;
};

export function isInPersonService(service: string): boolean {
  return Boolean(SERVICE_BY_ID[service as ServiceId]?.quoteInPerson);
}

/** True until the mechanic has sent a price, and while a declined quote is waiting for revision. */
export function awaitingInPersonQuote(job: InPersonFields): boolean {
  return Boolean(job.is_in_person_quote) && !["sent", "approved"].includes(job.in_person_quote_status ?? "");
}

export function canPayInPersonQuote(job: InPersonFields): boolean {
  return Boolean(job.is_in_person_quote) && job.in_person_quote_status === "approved" && ["accepted", "en_route", "in_progress"].includes(job.status ?? "");
}

/** Parts sent through Service mode are paid separately and must not be charged again. */
export function inPersonAmountDue(job: { quote_labor_cents?: number; quote_travel_cents?: number }): number {
  return Math.max(0, Number(job.quote_labor_cents ?? 0) + Number(job.quote_travel_cents ?? 0));
}

export function batchPaymentFilter(): string {
  return "((not is_in_person_quote and status = 'requested') or (is_in_person_quote and in_person_quote_status = 'approved' and status in ('accepted', 'en_route', 'in_progress')))";
}

export const BATCH_AMOUNT_SQL =
  "case when is_in_person_quote then quote_labor_cents + quote_travel_cents else quote_total_cents end as quote_total_cents";
