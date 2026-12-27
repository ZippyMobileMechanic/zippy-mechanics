-- Remove the four test submissions left from testing the Key Programming and Towing forms,
-- and the records that belong solely to them.
-- Matches only these exact IDs. Every other account, job and application is left untouched.
--   jobs:            3df96a0c-3181-40f0-9cc6-da4107d397da (key programming), b7c87a74-fd20-49f4-86b1-5a60dbf5e644 (towing)
--   guest customers: 0dc72005-af26-4233-a462-e76a411daa82, ccc187f6-0394-4a50-a243-6ee6569b0cef (only if they have no other jobs)
--   applications:    aee5e47b-70df-48c1-8d07-7963fbb16e0d (key programming), b59b5055-d774-468e-a374-42161780e573 (tow partner)
-- Idempotent: running again finds none of these IDs and changes nothing.

-- The two test jobs, only while they are still unassigned and unpaid (a job a mechanic has taken
-- or that has been paid is kept). Their job_events, reviews and inspection_photos cascade.
delete from jobs j
 where j.id in ('3df96a0c-3181-40f0-9cc6-da4107d397da', 'b7c87a74-fd20-49f4-86b1-5a60dbf5e644')
   and j.mechanic_id is null
   and j.payment_status = 'unpaid';

-- Notifications that link to one of the test jobs, only if that job is now gone.
delete from notifications n
 where (n.url like '%3df96a0c-3181-40f0-9cc6-da4107d397da%' or n.url like '%b7c87a74-fd20-49f4-86b1-5a60dbf5e644%')
   and not exists (
     select 1 from jobs j
      where j.id in ('3df96a0c-3181-40f0-9cc6-da4107d397da', 'b7c87a74-fd20-49f4-86b1-5a60dbf5e644')
        and n.url like '%' || j.id::text || '%'
   );

-- Events the test guests recorded on jobs that remain.
update job_events set actor_id = null
 where actor_id in ('0dc72005-af26-4233-a462-e76a411daa82', 'ccc187f6-0394-4a50-a243-6ee6569b0cef');

-- The two test guest customers, only if no job of theirs remains (as customer or mechanic)
-- and they are not tied to a review. Their sessions, notifications and other profile rows cascade.
delete from users u
 where u.id in ('0dc72005-af26-4233-a462-e76a411daa82', 'ccc187f6-0394-4a50-a243-6ee6569b0cef')
   and not exists (select 1 from jobs j where j.customer_id = u.id or j.mechanic_id = u.id)
   and not exists (select 1 from reviews r where r.customer_id = u.id or r.mechanic_id = u.id);

-- The two test applications, only while still pending and not linked to a created account.
delete from key_programming_applications
 where id = 'aee5e47b-70df-48c1-8d07-7963fbb16e0d'
   and status = 'pending'
   and mechanic_user_id is null;

delete from tow_partner_applications
 where id = 'b59b5055-d774-468e-a374-42161780e573'
   and status = 'pending'
   and mechanic_user_id is null;
