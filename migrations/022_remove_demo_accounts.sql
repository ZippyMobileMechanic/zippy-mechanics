-- Remove demo accounts (@zippy.demo) and the demo records that belong solely to them.
-- Real accounts (including the owner) and their records are never deleted.
-- Mixed records are detached instead: a real customer's job assigned to a demo mechanic is kept
-- with the mechanic unassigned; demo users who are tied to a real customer's job are kept but locked.
-- Idempotent: running again finds no @zippy.demo accounts and changes nothing.

create temporary table demo_users on commit drop as
  select id from users where lower(email) like '%@zippy.demo';

-- Demo jobs: requested by a demo account, and not assigned to a real mechanic.
-- job_events, reviews and inspection_photos on these jobs cascade.
delete from jobs j
 where j.customer_id in (select id from demo_users)
   and (j.mechanic_id is null or j.mechanic_id in (select id from demo_users));

-- Remaining reviews that involve a demo account (on jobs kept above).
delete from reviews
 where customer_id in (select id from demo_users)
    or mechanic_id in (select id from demo_users);

-- Real customers' jobs assigned to a demo mechanic: unassign the mechanic.
update jobs set mechanic_id = null
 where mechanic_id in (select id from demo_users);

-- Demo accounts that acted on or touched records that remain.
update job_events set actor_id = null where actor_id in (select id from demo_users);

-- Demo accounts still tied to a real customer's job cannot be deleted; lock them instead
-- (unusable password hash, all sessions removed) so they can no longer sign in.
delete from sessions
 where user_id in (select id from demo_users)
   and user_id in (select customer_id from jobs);
update users set password_hash = 'locked-demo-account'
 where id in (select id from demo_users)
   and id in (select customer_id from jobs);

-- Delete the demo accounts. Profiles, sessions, notifications, subscriptions, loyalty,
-- bonuses, test attempts, fleet vehicles and hire requests cascade.
delete from users
 where id in (select id from demo_users)
   and id not in (select customer_id from jobs);

drop table demo_users;
