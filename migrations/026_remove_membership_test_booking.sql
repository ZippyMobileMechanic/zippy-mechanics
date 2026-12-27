-- Remove the test customer and test booking created while checking that booking still
-- works after the customer membership plan was removed, and the records that belong only to them.
-- Matches only these exact IDs. Every other account and job is left untouched.
--   job:           c23b4000-0216-485f-afc1-bec1c488ffa1 (battery visit, unpaid, requested)
--   test customer: e9caad1f-5681-4e0c-9aa2-6d34e63588d5 (ac22-test-customer@example.com)
-- Idempotent: running again finds none of these IDs and changes nothing.

-- The test job, only while it is still unpaid and not completed (a paid or finished job is kept).
-- Its job_events, reviews and inspection_photos cascade.
delete from jobs j
 where j.id = 'c23b4000-0216-485f-afc1-bec1c488ffa1'
   and j.customer_id = 'e9caad1f-5681-4e0c-9aa2-6d34e63588d5'
   and j.payment_status = 'unpaid'
   and j.status in ('requested', 'cancelled', 'declined');

-- Notifications that link to the test job, only if that job is now gone.
delete from notifications n
 where n.url like '%c23b4000-0216-485f-afc1-bec1c488ffa1%'
   and not exists (select 1 from jobs j where j.id = 'c23b4000-0216-485f-afc1-bec1c488ffa1');

-- Events the test customer recorded on jobs that remain.
update job_events set actor_id = null
 where actor_id = 'e9caad1f-5681-4e0c-9aa2-6d34e63588d5';

-- The test customer, only if no job of theirs remains and they are not tied to a review.
-- Their sessions, notifications and loyalty rows cascade.
delete from users u
 where u.id = 'e9caad1f-5681-4e0c-9aa2-6d34e63588d5'
   and u.email = 'ac22-test-customer@example.com'
   and not exists (select 1 from jobs j where j.customer_id = u.id or j.mechanic_id = u.id)
   and not exists (select 1 from reviews r where r.customer_id = u.id or r.mechanic_id = u.id);
