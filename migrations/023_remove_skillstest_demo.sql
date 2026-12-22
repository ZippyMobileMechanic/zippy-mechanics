-- Remove the leftover test mechanic account skillstest-demo@example.com and records that belong only to it.
-- Matches only that exact email. Other accounts and their records are never deleted.
-- If it is tied to a job as the customer, the job is kept and the account is locked instead of deleted.
-- If it is assigned as mechanic on a job, the job is kept with the mechanic unassigned.
-- Idempotent: running again finds no such account and changes nothing.

create temporary table test_users on commit drop as
  select id from users where lower(email) = 'skillstest-demo@example.com';

-- Jobs this test account requested: delete only if no real mechanic is assigned.
delete from jobs j
 where j.customer_id in (select id from test_users)
   and (j.mechanic_id is null or j.mechanic_id in (select id from test_users));

-- Reviews involving the test account.
delete from reviews
 where customer_id in (select id from test_users)
    or mechanic_id in (select id from test_users);

-- Jobs assigned to the test mechanic: keep the job, unassign the mechanic.
update jobs set mechanic_id = null
 where mechanic_id in (select id from test_users);

-- Events the test account recorded on jobs that remain.
update job_events set actor_id = null where actor_id in (select id from test_users);

-- If the test account still requested a job (assigned to a real mechanic), lock it instead of deleting.
delete from sessions
 where user_id in (select id from test_users)
   and user_id in (select customer_id from jobs);
update users set password_hash = 'locked-test-account'
 where id in (select id from test_users)
   and id in (select customer_id from jobs);

-- Delete the test account. Profile, skills-test attempts, sessions, notifications, etc. cascade.
delete from users
 where id in (select id from test_users)
   and id not in (select customer_id from jobs);

drop table test_users;
