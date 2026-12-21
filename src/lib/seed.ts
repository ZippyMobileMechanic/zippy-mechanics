import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { DEFAULT_AVAILABILITY } from "./catalog";
import { query } from "./db";
import { hashPassword } from "./password";
import { quoteJob } from "./pricing";

const DEMO_PASSWORD = "ZippyDemo-2026";

type SeedMechanic = {
  id: string;
  email: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  radius: number;
  rate: number;
  skills: string[];
  certifications: string[];
  tools: string;
  vehicle: string;
  bio: string;
  status: "approved" | "pending";
  rating: number;
  reviews: number;
  jobs: number;
};

const MECHANICS: SeedMechanic[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    email: "luis@zippy.demo",
    name: "Luis Ortega",
    city: "Waukegan",
    lat: 42.3636,
    lng: -87.8448,
    radius: 18,
    rate: 9500,
    skills: ["brakes", "diagnostics", "battery", "check_engine", "other"],
    certifications: ["ASE Master", "ASE Brakes"],
    tools: "Scan tool, jack, torque wrench, brake kit",
    vehicle: "2019 Ford Transit",
    bio: "Former dealer tech. I come to driveways from Waukegan to Gurnee and explain the repair before I start.",
    status: "approved",
    rating: 4.9,
    reviews: 38,
    jobs: 126,
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    email: "priya@zippy.demo",
    name: "Priya Shah",
    city: "Libertyville",
    lat: 42.2831,
    lng: -87.9531,
    radius: 16,
    rate: 8800,
    skills: ["oil", "battery", "diagnostics", "tire", "other"],
    certifications: ["ASE A1", "ASE A6"],
    tools: "Battery tester, floor jack, oil service kit",
    vehicle: "2021 Honda Odyssey",
    bio: "Maintenance and no-start calls around Libertyville, Mundelein, and Vernon Hills.",
    status: "approved",
    rating: 4.8,
    reviews: 29,
    jobs: 94,
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    email: "marcus@zippy.demo",
    name: "Marcus Bell",
    city: "Gurnee",
    lat: 42.3703,
    lng: -87.902,
    radius: 20,
    rate: 9200,
    skills: ["brakes", "tire", "battery", "oil", "other"],
    certifications: ["ASE Brakes", "ASE Suspension"],
    tools: "Impact, tire machine adapter, brake lathe on call",
    vehicle: "2018 Ram ProMaster",
    bio: "Brakes and tires for families around Gurnee Mills and the north shore towns.",
    status: "approved",
    rating: 4.7,
    reviews: 21,
    jobs: 71,
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    email: "elena@zippy.demo",
    name: "Elena Vasquez",
    city: "Highland Park",
    lat: 42.1817,
    lng: -87.8003,
    radius: 16,
    rate: 11000,
    skills: ["diagnostics", "check_engine", "battery", "cooling", "other"],
    certifications: ["ASE Master", "ASE L1"],
    tools: "Factory-level scan tools, smoke machine, multimeter",
    vehicle: "2022 Toyota Sienna",
    bio: "Electrical and check-engine work. I tell you what I found, with photos, before any parts go on.",
    status: "approved",
    rating: 5,
    reviews: 17,
    jobs: 54,
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    email: "chris@zippy.demo",
    name: "Chris Nguyen",
    city: "Mundelein",
    lat: 42.2631,
    lng: -88.004,
    radius: 22,
    rate: 8200,
    skills: ["oil", "cooling", "battery", "tire", "other"],
    certifications: ["ASE A1", "ASE A4"],
    tools: "Coolant pressure tester, jump pack, oil kit",
    vehicle: "2017 Chevy Express",
    bio: "Same-day oil, batteries, and cooling calls across central Lake County.",
    status: "approved",
    rating: 4.6,
    reviews: 24,
    jobs: 80,
  },
  {
    id: "11111111-1111-4111-8111-111111111106",
    email: "dana@zippy.demo",
    name: "Dana Whitfield",
    city: "Lake Zurich",
    lat: 42.1969,
    lng: -88.0934,
    radius: 15,
    rate: 9000,
    skills: ["oil", "brakes", "diagnostics", "other"],
    certifications: ["ASE A5"],
    tools: "Brake tools, scan tool, portable lift pads",
    vehicle: "2020 Ford Transit Connect",
    bio: "Independent tech covering Lake Zurich, Hawthorn Woods, and Deer Park.",
    status: "pending",
    rating: 0,
    reviews: 0,
    jobs: 0,
  },
];

const CUSTOMER_ID = "22222222-2222-4222-8222-222222222201";
const DEALERSHIP_ID = "22222222-2222-4222-8222-222222222202";
const ADMIN_ID = "33333333-3333-4333-8333-333333333301";

export async function seedIfNeeded(): Promise<void> {
  await ensureAdmin();
  const seeded = await query<{ value: string }>("select value from app_meta where key = $1", ["seed_v1"]);
  if (seeded[0]?.value === "done") {
    await ensureDealership();
    return;
  }

  const demoHash = await hashPassword(DEMO_PASSWORD);
  await query(
    `insert into users (id, email, password_hash, name, role, phone)
     values ($1, $2, $3, $4, 'customer', $5)
     on conflict (email) do nothing`,
    [CUSTOMER_ID, "maya@zippy.demo", demoHash, "Maya Chen", "847-555-0142"],
  );

  for (const mechanic of MECHANICS) {
    await query(
      `insert into users (id, email, password_hash, name, role, phone)
       values ($1, $2, $3, $4, 'mechanic', $5)
       on conflict (email) do nothing`,
      [mechanic.id, mechanic.email, demoHash, mechanic.name, "847-555-0100"],
    );
    await query(
      `insert into mechanic_profiles (
         user_id, display_name, bio, city, lat, lng, service_radius_miles, hourly_rate_cents,
         skills, certifications, tools, vehicle, availability, status, contractor_ack,
         w9_legal_name, w9_business_name, w9_tax_class, w9_address, w9_mock_last4, w9_status,
         background_check_status, rating_avg, rating_count, jobs_completed
       ) values (
         $1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12,$13::jsonb,$14,true,
         $15,$16,'individual',$17,'0000',$18,$19,$20,$21,$22
       )
       on conflict (user_id) do nothing`,
      [
        mechanic.id,
        mechanic.name,
        mechanic.bio,
        mechanic.city,
        mechanic.lat,
        mechanic.lng,
        mechanic.radius,
        mechanic.rate,
        JSON.stringify(mechanic.skills),
        JSON.stringify(mechanic.certifications),
        mechanic.tools,
        mechanic.vehicle,
        JSON.stringify(DEFAULT_AVAILABILITY),
        mechanic.status,
        mechanic.name,
        `${mechanic.name} Mobile Service`,
        `${mechanic.city}, IL`,
        mechanic.status === "approved" ? "submitted_mock" : "submitted_mock",
        mechanic.status === "approved" ? "clear" : "pending",
        mechanic.rating,
        mechanic.reviews,
        mechanic.jobs,
      ],
    );
  }

  await seedSampleJobs();
  await query(
    "insert into app_meta (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value",
    ["seed_v1", "done"],
  );
  await ensureDealership();
}

async function seedSampleJobs(): Promise<void> {
  const existing = await query<{ id: string }>("select id from jobs limit 1");
  if (existing.length > 0) return;

  const luis = MECHANICS[0];
  const priya = MECHANICS[1];
  const samples = [
    {
      id: "44444444-4444-4444-8444-444444444401",
      mechanic: luis,
      status: "requested",
      service: "battery",
      problem: "Car clicked twice and will not start in the driveway.",
      year: 2016,
      make: "Toyota",
      model: "RAV4",
      town: "Waukegan",
      lat: 42.3601,
      lng: -87.8512,
      hoursFromNow: 3,
      payment: "mock_authorized",
    },
    {
      id: "44444444-4444-4444-8444-444444444402",
      mechanic: priya,
      status: "en_route",
      service: "oil",
      problem: "Oil change is overdue and I cannot get to a shop this week.",
      year: 2019,
      make: "Honda",
      model: "CR-V",
      town: "Libertyville",
      lat: 42.2848,
      lng: -87.9482,
      hoursFromNow: 1,
      payment: "mock_authorized",
    },
    {
      id: "44444444-4444-4444-8444-444444444403",
      mechanic: luis,
      status: "completed",
      service: "brakes",
      problem: "Squeal when stopping, worse in the morning.",
      year: 2014,
      make: "Ford",
      model: "Escape",
      town: "Gurnee",
      lat: 42.3712,
      lng: -87.9104,
      hoursFromNow: -30,
      payment: "mock_paid",
    },
  ] as const;

  for (const sample of samples) {
    const quote = quoteJob({
      serviceType: sample.service,
      hourlyRateCents: sample.mechanic.rate,
      customerLat: sample.lat,
      customerLng: sample.lng,
      mechanicLat: sample.mechanic.lat,
      mechanicLng: sample.mechanic.lng,
    });
    const scheduled = new Date(Date.now() + sample.hoursFromNow * 60 * 60 * 1000).toISOString();
    await query(
      `insert into jobs (
         id, customer_id, mechanic_id, status, service_type, problem, vehicle_year, vehicle_make, vehicle_model,
         location_label, lat, lng, scheduled_at, quote_labor_cents, quote_travel_cents, quote_parts_cents,
         quote_total_cents, platform_fee_cents, mechanic_payout_cents, payment_status
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
       on conflict (id) do nothing`,
      [
        sample.id,
        CUSTOMER_ID,
        sample.mechanic.id,
        sample.status,
        sample.service,
        sample.problem,
        sample.year,
        sample.make,
        sample.model,
        `${sample.town}, IL`,
        sample.lat,
        sample.lng,
        scheduled,
        quote.laborCents,
        quote.travelCents,
        quote.partsCents,
        quote.totalCents,
        quote.platformFeeCents,
        quote.mechanicPayoutCents,
        sample.payment,
      ],
    );
    await query(
      "insert into job_events (id, job_id, status, note, actor_id) values ($1, $2, $3, $4, $5)",
      [crypto.randomUUID(), sample.id, "requested", "Customer requested this visit.", CUSTOMER_ID],
    );
    if (sample.status !== "requested") {
      await query(
        "insert into job_events (id, job_id, status, note, actor_id) values ($1, $2, $3, $4, $5)",
        [crypto.randomUUID(), sample.id, sample.status, "Sample job for the Lake County demo.", sample.mechanic.id],
      );
    }
  }

  await query(
    `insert into reviews (id, job_id, customer_id, mechanic_id, rating, comment)
     values ($1, $2, $3, $4, 5, $5)
     on conflict (job_id) do nothing`,
    [
      "55555555-5555-4555-8555-555555555501",
      "44444444-4444-4444-8444-444444444403",
      CUSTOMER_ID,
      luis.id,
      "Luis showed up on time and the brakes are quiet again.",
    ],
  );
}

async function ensureDealership(): Promise<void> {
  const demoHash = await hashPassword(DEMO_PASSWORD);
  await query(
    `insert into users (id, email, password_hash, name, role, phone)
     values ($1, $2, $3, $4, 'dealership', $5)
     on conflict (email) do nothing`,
    [DEALERSHIP_ID, "lakeside@zippy.demo", demoHash, "Jordan Hale", "847-555-0198"],
  );
  const users = await query<{ id: string }>("select id from users where email = $1", ["lakeside@zippy.demo"]);
  const userId = users[0]?.id;
  if (!userId) return;
  await query(
    `insert into dealership_profiles (user_id, dealership_name, contact_name, city, lat, lng, address)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (user_id) do nothing`,
    [userId, "Lakeside Motors", "Jordan Hale", "Libertyville", 42.2831, -87.9531, "Libertyville, IL"],
  );

  const existing = await query<{ id: string }>("select id from jobs where id = $1", [
    "44444444-4444-4444-8444-444444444404",
  ]);
  if (existing[0]) return;

  const priya = MECHANICS[1];
  const quote = quoteJob({
    serviceType: "diagnostics",
    hourlyRateCents: priya.rate,
    customerLat: 42.2831,
    customerLng: -87.9531,
    mechanicLat: priya.lat,
    mechanicLng: priya.lng,
  });
  const scheduled = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
  await query(
    `insert into jobs (
       id, customer_id, mechanic_id, status, service_type, problem, vehicle_year, vehicle_make, vehicle_model,
       location_label, lat, lng, scheduled_at, quote_labor_cents, quote_travel_cents, quote_parts_cents,
       quote_total_cents, platform_fee_cents, mechanic_payout_cents, payment_status, payment_provider,
       requester_kind, stock_number, dealership_name
     ) values ($1,$2,$3,'requested',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,'mock_authorized','mock','dealership',$19,$20)
     on conflict (id) do nothing`,
    [
      "44444444-4444-4444-8444-444444444404",
      userId,
      priya.id,
      "diagnostics",
      "Trade-in will not start on the lot and needs a mobile diagnosis.",
      2021,
      "Ford",
      "F-150",
      "Libertyville dealership lot",
      42.2831,
      -87.9531,
      scheduled,
      quote.laborCents,
      quote.travelCents,
      quote.partsCents,
      quote.totalCents,
      quote.platformFeeCents,
      quote.mechanicPayoutCents,
      "LM-2041",
      "Lakeside Motors",
    ],
  );
  await query(
    "insert into job_events (id, job_id, status, note, actor_id) values ($1, $2, $3, $4, $5)",
    [
      crypto.randomUUID(),
      "44444444-4444-4444-8444-444444444404",
      "requested",
      "Lakeside Motors requested a mechanic for stock LM-2041.",
      userId,
    ],
  );
}

async function ensureAdmin(): Promise<void> {
  const email = (process.env.ADMIN_EMAIL?.trim() || "michael@zippymechanics.local").toLowerCase();
  const password = await adminPassword();
  if (!password) {
    console.warn("Zippy Mechanics: ADMIN_PASSWORD is not set, so the owner admin account was not created.");
    return;
  }
  const existing = await query<{ id: string; password_hash: string }>(
    "select id, password_hash from users where email = $1",
    [email],
  );
  const hash = await hashPassword(password);
  if (!existing[0]) {
    await query(
      `insert into users (id, email, password_hash, name, role, phone)
       values ($1, $2, $3, $4, 'admin', '')`,
      [ADMIN_ID, email, hash, "Michael"],
    );
    return;
  }
  if (process.env.ADMIN_PASSWORD?.trim()) {
    await query("update users set password_hash = $1, role = 'admin', name = 'Michael' where id = $2", [
      hash,
      existing[0].id,
    ]);
  }
}

async function adminPassword(): Promise<string | null> {
  const fromEnv = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (fromEnv) return fromEnv;
  // Published hosts set CURSOR_APP_ID. A local `next start` is production mode too,
  // but it still needs a generated owner password for the demo.
  if (process.env.CURSOR_APP_ID) return null;

  const file = path.join(process.cwd(), ".data", "admin-password");
  try {
    const saved = (await readFile(file, "utf8")).trim();
    if (saved) return saved;
  } catch {
    // First local start: create a password that is not stored in the repo.
  }
  const generated = randomBytes(18).toString("base64url");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${generated}\n`, { mode: 0o600 });
  return generated;
}
