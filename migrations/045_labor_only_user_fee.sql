-- Labor-only pricing: the displayed user fee is 25% of labor plus the Service mode parts markup.
-- Parts cost passes through so Zippy can buy the parts. When the owner or Zippy staff work a job,
-- no mechanic payout is created.
create or replace function keep_owner_job_revenue() returns trigger as $$
begin
  if new.mechanic_id is not null and exists (select 1 from users u where u.id = new.mechanic_id and u.role in ('admin', 'staff')) then
    new.platform_fee_cents := floor((
      greatest(0, coalesce(new.quote_labor_cents, 0))
      + greatest(0, coalesce(new.service_parts_cents, 0) - least(greatest(0, coalesce(new.service_parts_cents, 0)), greatest(0, coalesce(new.service_parts_cost_cents, 0))))
    ) * 0.25 + 0.5);
    new.mechanic_payout_cents := 0;
    new.mechanic_payout_percent := 0;
  end if;
  return new;
end;
$$ language plpgsql;
