-- The displayed user fee is always 25% of the customer's total.
-- When the owner or Zippy staff work a job themselves, no mechanic payout is created and Zippy keeps the full payment.
create or replace function keep_owner_job_revenue() returns trigger as $$
begin
  if new.mechanic_id is not null and exists (select 1 from users u where u.id = new.mechanic_id and u.role in ('admin', 'staff')) then
    new.platform_fee_cents := floor((
      greatest(0, coalesce(new.quote_labor_cents, 0))
      + greatest(0, coalesce(new.quote_travel_cents, 0))
      + case when coalesce(new.is_emergency, false) then greatest(0, coalesce(new.roadside_parts_cents, 0)) else greatest(0, coalesce(new.quote_parts_cents, 0)) end
      + greatest(0, coalesce(new.service_parts_cents, 0))
    ) * 0.25 + 0.5);
    new.mechanic_payout_cents := 0;
    new.mechanic_payout_percent := 0;
  end if;
  return new;
end;
$$ language plpgsql;
