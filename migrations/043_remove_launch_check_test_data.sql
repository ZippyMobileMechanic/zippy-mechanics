-- Remove the labeled data created by the live launch-readiness check on 2026-12-30.
-- Only the exact test accounts below and records tied to them are deleted.
-- Real accounts, jobs and other records are left untouched.

create temp table launch_test_users on commit drop as
select id from users
 where id in ('e75e7444-4140-44cb-bd89-78a6e983ce43', '01524d7d-fddb-4cc2-8919-d03b9e415636', 'b6eb493a-3fc1-4ad5-ad85-91c9b8199844', '039b297b-48b6-41f8-8827-4a76a09cde20', '4de2fefe-4366-43b5-b069-225b44fe9569', '738a6413-f073-46b3-a5bf-0ae22ca74969', '89e708a5-c7b3-4c34-94f7-55e57f1a3b91', 'a608c3a0-8e15-4b1d-bced-aa07719d73bb', 'f1aca1e8-c251-4b44-bd99-51534311146a', '8bb359f9-7721-448b-be0e-2810744ca67f', 'b24a61f4-bd35-4510-b057-78a8efa3ba29', '3f4cedae-a70e-4f9e-9acf-13dcf0ec47d3', '9487e1b8-d5e7-4ffe-8c0d-38160685c1f0', '70d7c0bd-6f70-4cd8-845b-1c57c46e3d67')
   and role not in ('admin','staff')
   and (
     lower(email) like 'zippy-launch-test%@example.com'
     or (is_guest and name = 'Zippy Launch Test')
   );

create temp table launch_test_jobs on commit drop as
select id, fleet_batch_id from jobs
 where customer_id in (select id from launch_test_users);

do $$
begin
  if exists (select 1 from jobs j join launch_test_jobs t on t.id=j.id where j.payment_status not in ('unpaid','stripe_requires_payment')) then
    raise exception 'A launch-test job has a payment; cleanup stopped.';
  end if;
  if exists (select 1 from jobs j where j.mechanic_id in (select id from launch_test_users) and j.id not in (select id from launch_test_jobs)) then
    raise exception 'A launch-test mechanic is assigned to another job; cleanup stopped.';
  end if;
  if exists (select 1 from jobs j where j.problem like '%LAUNCH TEST%' and j.id not in (select id from launch_test_jobs)) then
    raise exception 'A labeled launch-test job belongs to an unexpected account; cleanup stopped.';
  end if;
end $$;

delete from page_visits
 where (created_at >= '2026-12-30T13:30:40Z' and visitor_id in ('e6061903-f40f-4db0-8d5c-1b11878e5af8', '1a7c989c-7c52-4a95-aa18-a2591db50d0a', '87d3dfc5-1c50-432e-b162-1356c5609909', '8842fe12-ae24-4979-9ce8-04350c753a3d', '84dc7cd4-1f40-4bb9-86d0-45a2af81e422', 'adebed26-8bb3-4145-8f48-d84748679cf0', '6879794d-c546-4ade-819a-3da837a5a8ba', '981d73a2-8769-4c70-8d6b-ced644c9de06', '9e465eaa-5907-44f3-9fcc-d3e3b651a6b5', 'ef2bc8c8-e606-4bc9-8619-cb6a15c39924', '36a98d51-9941-475c-bc83-40f58503ba56', '1a9ca3fa-693e-4e8b-a672-e97a6c995f71', '3a13fe86-a6f5-4cf5-8e4a-72e3ce863de7', 'be1636a6-8718-4423-849c-6c705c070f5e', 'ec9da226-3cd1-453e-a6ac-6f465de74f14', '647ebe53-43de-4d6d-9499-3479d4b49691', 'e4aad556-4700-4567-ac4f-f7145c517d3b', 'e8f469bf-53c2-48da-a00e-fdcca27114d0', '701665ca-158d-4167-baec-db5db6a74f0f', 'c41a406e-b230-4bf5-890b-37f61c20b434', 'e9b9a042-5fcb-4995-bb54-5befe04a51e0', 'e962103f-741d-4abb-aaed-34a6a6ad93de', '672b172e-d259-4a9a-a9a8-0a68404dcd26', '665d3a20-b304-4811-bab7-7f2aa072ebf2', 'a1ade6ba-4662-4836-90f1-5fe3f2a3ae0f', '487abe34-820a-4a93-bd9d-70eab6e396e7', 'a07c748d-d7e1-4bdd-ad5d-8cf4eb61ebad', 'c12dae30-a322-4b22-aaeb-a4654cad01a2', '246d8d85-bdc2-4524-a39a-611370f40dd6', 'b2dc6cf3-0fcb-4432-9bbd-57d5018d993b', '350b0d65-5b4e-4a3b-a422-bc32d377dabf', 'efc0bfee-871c-4c7d-8354-7bc14fe98ff5', '62e9e63d-860c-4137-b1d5-482073b8e5f4', '43513f9b-c86a-4adc-915b-f92b93c1698a', 'af8d7fbd-b2e5-40b9-9bc0-1e6b550097c6', 'a2ac4f4d-6200-4c11-a3e4-147f386ccf6e', 'b09b4cd1-a919-4cb4-b084-a1c7bc38eb2e', '1382848e-100b-49fa-b673-bae2a8df31b3', '41787573-964c-4b6a-ae6c-68b3778b4d99', '4eecff88-cb72-4c0a-9f1e-e1b21c91750f', '78b04bf8-bde6-4d39-8b6b-cc29862c1fa3', 'cea79849-31b4-4461-8aa0-b17e0f52c89d', 'd192f2a8-de6e-4fae-b4f9-70f52633d0ee', 'd12a17ef-ea6c-4f88-aa3d-ca978a6b78e5', 'ab063d03-6ee5-4bdd-91c9-d96c5b16331c', '05c5b8f5-d5cc-43ba-8edd-5ce331041df6', '6c54968b-16bf-46f8-a781-f2b4678265ed', '8882cf84-3e9d-4238-94e6-9c66f080dab6', '71d2b829-b2bb-420a-aa41-02285274480d', 'e1b0c5cc-85e4-46c6-944a-d598e05ed1ba', '24e2973e-55bb-4c10-a91e-03c0c571094f', '654ad994-1db0-4de6-ae67-18fd42f62cb4', 'fcf04d51-3498-4de3-a505-3c1ce1e77700', '95b6792f-d316-489c-9d92-c23814274d5b', '0c9955f8-5e02-476f-ac29-397955e286ec', '6ad88e1d-e4d9-4a7d-8c05-c4fd23eea90c', 'c8552b48-94ab-495f-b3c3-87f478ea019a', '0f6eac73-1ebb-4c1c-97db-cf2a24d536d5', '16a15be2-87f6-4344-88e5-f6a322f996ee', '5385a02f-1c77-4240-a8a5-d508fb75eb58', '21c995db-2558-49d7-abd7-6444d34a796c', '2fce3e3d-f782-426d-9f6f-adc7130f1722', '19bc4226-cc4d-4c4a-80c7-ab7298a5c132'))
    or exists (select 1 from launch_test_jobs t where position(t.id::text in page_visits.path)>0)
    or exists (select 1 from launch_test_jobs t where t.fleet_batch_id is not null and position(t.fleet_batch_id::text in page_visits.path)>0);

delete from notifications n
 where n.user_id in (select id from launch_test_users)
    or exists (select 1 from launch_test_jobs t where position(t.id::text in coalesce(n.url,''))>0);

delete from job_events
 where job_id in (select id from launch_test_jobs);
update job_events set actor_id=null
 where actor_id in (select id from launch_test_users);

delete from reviews
 where job_id in (select id from launch_test_jobs)
    or customer_id in (select id from launch_test_users)
    or mechanic_id in (select id from launch_test_users);
delete from loyalty_ledger
 where user_id in (select id from launch_test_users);
delete from jobs where id in (select id from launch_test_jobs);

delete from merch_order_items
 where order_id in (
   select id from merch_orders
    where lower(customer_email) like 'zippy-launch-test%@example.com'
       or customer_user_id in (select id from launch_test_users)
 );
delete from merch_orders
 where lower(customer_email) like 'zippy-launch-test%@example.com'
    or customer_user_id in (select id from launch_test_users);
delete from merch_notify where lower(email) like 'zippy-launch-test%@example.com';
delete from ad_orders where lower(email) like 'zippy-launch-test%@example.com';
delete from sponsor_inquiries where lower(email) like 'zippy-launch-test%@example.com';
delete from support_tickets where lower(email) like 'zippy-launch-test%@example.com';
delete from key_programming_applications where lower(email) like 'zippy-launch-test%@example.com';
delete from tow_partner_applications where lower(email) like 'zippy-launch-test%@example.com';
delete from dealership_hire_requests where dealership_id in (select id from launch_test_users);
delete from fleet_vehicles where owner_id in (select id from launch_test_users);
delete from mechanic_test_attempts where mechanic_id in (select id from launch_test_users);
delete from sessions where user_id in (select id from launch_test_users);
delete from users where id in (select id from launch_test_users);
