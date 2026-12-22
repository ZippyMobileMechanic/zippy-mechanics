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
    bio: "Same-day oil, batteries, and cooling calls across central Lake County and nearby suburbs.",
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

const ALL_SERVICES = ["oil", "brakes", "battery", "diagnostics", "tire", "check_engine", "cooling", "other", "multipoint"];

const ILLINOIS_MECHANICS: SeedMechanic[] = [
  {
    id: "11111111-1111-4111-8111-111111111201",
    email: "aisha@zippy.demo",
    name: "Aisha Rahman",
    city: "Chicago",
    lat: 41.8781,
    lng: -87.6298,
    radius: 40,
    rate: 10500,
    skills: ALL_SERVICES,
    certifications: ["ASE Master"],
    tools: "Scan tool, jack, battery tester, brake kit",
    vehicle: "2022 Ford Transit",
    bio: "Mobile repairs across Chicago and the close-in suburbs.",
    status: "approved",
    rating: 4.9,
    reviews: 64,
    jobs: 210,
  },
  {
    id: "11111111-1111-4111-8111-111111111202",
    email: "jordan@zippy.demo",
    name: "Jordan Miles",
    city: "Naperville",
    lat: 41.7508,
    lng: -88.1535,
    radius: 40,
    rate: 9800,
    skills: ALL_SERVICES,
    certifications: ["ASE A5", "ASE A6"],
    tools: "Brake kit, scan tool, jump pack",
    vehicle: "2020 Ram ProMaster",
    bio: "West and southwest suburb calls from Naperville through Joliet and Aurora.",
    status: "approved",
    rating: 4.8,
    reviews: 41,
    jobs: 133,
  },
  {
    id: "11111111-1111-4111-8111-111111111203",
    email: "samira@zippy.demo",
    name: "Samira Cole",
    city: "Rockford",
    lat: 42.2711,
    lng: -89.094,
    radius: 40,
    rate: 9000,
    skills: ALL_SERVICES,
    certifications: ["ASE A1", "ASE Brakes"],
    tools: "Oil kit, brake tools, scan tool",
    vehicle: "2019 Chevy Express",
    bio: "Northern Illinois coverage around Rockford, Belvidere, and Freeport.",
    status: "approved",
    rating: 4.7,
    reviews: 28,
    jobs: 90,
  },
  {
    id: "11111111-1111-4111-8111-111111111204",
    email: "owen@zippy.demo",
    name: "Owen Hart",
    city: "Peoria",
    lat: 40.6936,
    lng: -89.589,
    radius: 40,
    rate: 8600,
    skills: ALL_SERVICES,
    certifications: ["ASE Master"],
    tools: "Scan tool, cooling tester, tire kit",
    vehicle: "2021 Ford Transit",
    bio: "Central Illinois visits around Peoria, Pekin, and Bloomington.",
    status: "approved",
    rating: 4.8,
    reviews: 33,
    jobs: 108,
  },
  {
    id: "11111111-1111-4111-8111-111111111205",
    email: "nina@zippy.demo",
    name: "Nina Patel",
    city: "Springfield",
    lat: 39.7817,
    lng: -89.6501,
    radius: 40,
    rate: 8800,
    skills: ALL_SERVICES,
    certifications: ["ASE A6", "ASE L1"],
    tools: "Electrical meter, scan tool, battery kit",
    vehicle: "2018 Honda Odyssey",
    bio: "Capital-city calls and nearby towns including Jacksonville and Lincoln.",
    status: "approved",
    rating: 4.9,
    reviews: 22,
    jobs: 76,
  },
  {
    id: "11111111-1111-4111-8111-111111111206",
    email: "leo@zippy.demo",
    name: "Leo Grant",
    city: "Champaign",
    lat: 40.1164,
    lng: -88.2434,
    radius: 40,
    rate: 8700,
    skills: ALL_SERVICES,
    certifications: ["ASE A4", "ASE A5"],
    tools: "Brake tools, scan tool, jump pack",
    vehicle: "2020 Toyota Sienna",
    bio: "East-central Illinois coverage for Champaign, Urbana, and Danville.",
    status: "approved",
    rating: 4.6,
    reviews: 19,
    jobs: 61,
  },
  {
    id: "11111111-1111-4111-8111-111111111207",
    email: "harper@zippy.demo",
    name: "Harper Quinn",
    city: "Moline",
    lat: 41.5067,
    lng: -90.5151,
    radius: 40,
    rate: 8400,
    skills: ALL_SERVICES,
    certifications: ["ASE A1"],
    tools: "Oil kit, battery tester, tire plug kit",
    vehicle: "2017 Chevy Express",
    bio: "Quad Cities and nearby western Illinois towns.",
    status: "approved",
    rating: 4.7,
    reviews: 16,
    jobs: 48,
  },
  {
    id: "11111111-1111-4111-8111-111111111208",
    email: "riley@zippy.demo",
    name: "Riley Brooks",
    city: "Carbondale",
    lat: 37.7273,
    lng: -89.2168,
    radius: 40,
    rate: 8300,
    skills: ALL_SERVICES,
    certifications: ["ASE Brakes"],
    tools: "Brake kit, jack, scan tool",
    vehicle: "2019 Ford Transit Connect",
    bio: "Southern Illinois coverage around Carbondale, Marion, and Mount Vernon.",
    status: "approved",
    rating: 4.8,
    reviews: 14,
    jobs: 39,
  },
  {
    id: "11111111-1111-4111-8111-111111111209",
    email: "casey@zippy.demo",
    name: "Casey Nguyen",
    city: "Belleville",
    lat: 38.5201,
    lng: -89.984,
    radius: 40,
    rate: 9100,
    skills: ALL_SERVICES,
    certifications: ["ASE Master"],
    tools: "Scan tool, brake kit, cooling tester",
    vehicle: "2021 Ram ProMaster",
    bio: "Metro East visits for Belleville, Collinsville, Alton, and East St. Louis.",
    status: "approved",
    rating: 4.9,
    reviews: 27,
    jobs: 84,
  },
  {
    id: "11111111-1111-4111-8111-111111111210",
    email: "morgan@zippy.demo",
    name: "Morgan Ellis",
    city: "Quincy",
    lat: 39.9356,
    lng: -91.4099,
    radius: 40,
    rate: 8200,
    skills: ALL_SERVICES,
    certifications: ["ASE A6"],
    tools: "Battery tester, scan tool, oil kit",
    vehicle: "2018 Ford Transit",
    bio: "Western Illinois coverage around Quincy and the river towns.",
    status: "approved",
    rating: 4.5,
    reviews: 11,
    jobs: 32,
  },
  {
    id: "11111111-1111-4111-8111-111111111211",
    email: "drew@zippy.demo",
    name: "Drew Coleman",
    city: "Kankakee",
    lat: 41.12,
    lng: -87.8612,
    radius: 40,
    rate: 8500,
    skills: ALL_SERVICES,
    certifications: ["ASE A4"],
    tools: "Scan tool, jack, tire kit",
    vehicle: "2016 Chevy Express",
    bio: "Kankakee, Pontiac, and the towns between Chicago and Champaign.",
    status: "approved",
    rating: 4.6,
    reviews: 13,
    jobs: 44,
  },
  {
    id: "11111111-1111-4111-8111-111111111212",
    email: "blair@zippy.demo",
    name: "Blair Hutchins",
    city: "Effingham",
    lat: 39.12,
    lng: -88.5434,
    radius: 40,
    rate: 8400,
    skills: ALL_SERVICES,
    certifications: ["ASE A5"],
    tools: "Brake tools, scan tool, jump pack",
    vehicle: "2020 Ford Transit",
    bio: "South-central Illinois calls around Effingham, Mattoon, and Salem.",
    status: "approved",
    rating: 4.7,
    reviews: 12,
    jobs: 37,
  },
  {
    id: "11111111-1111-4111-8111-111111111213",
    email: "quinn@zippy.demo",
    name: "Quinn Adler",
    city: "Sterling",
    lat: 41.7886,
    lng: -89.6962,
    radius: 40,
    rate: 8300,
    skills: ALL_SERVICES,
    certifications: ["ASE A1", "ASE A6"],
    tools: "Oil kit, battery tester, scan tool",
    vehicle: "2019 Honda Odyssey",
    bio: "Northwest Illinois coverage for Sterling, Dixon, and nearby towns.",
    status: "approved",
    rating: 4.6,
    reviews: 10,
    jobs: 29,
  },
  {
    id: "11111111-1111-4111-8111-111111111214",
    email: "reese@zippy.demo",
    name: "Reese Dalton",
    city: "Cairo",
    lat: 37.0053,
    lng: -89.1765,
    radius: 40,
    rate: 8000,
    skills: ALL_SERVICES,
    certifications: ["ASE Brakes"],
    tools: "Jack, brake kit, jump pack",
    vehicle: "2015 Chevy Express",
    bio: "Far southern Illinois, including Cairo and the towns north toward Carbondale.",
    status: "approved",
    rating: 4.4,
    reviews: 8,
    jobs: 21,
  },
  {
    id: "11111111-1111-4111-8111-111111111215",
    email: "skyler@zippy.demo",
    name: "Skyler Boone",
    city: "Macomb",
    lat: 40.4592,
    lng: -90.6718,
    radius: 40,
    rate: 8100,
    skills: ALL_SERVICES,
    certifications: ["ASE A4"],
    tools: "Scan tool, tire kit, oil kit",
    vehicle: "2018 Ford Transit Connect",
    bio: "West-central Illinois around Macomb and Galesburg.",
    status: "approved",
    rating: 4.5,
    reviews: 9,
    jobs: 26,
  },
  {
    id: "11111111-1111-4111-8111-111111111216",
    email: "avery@zippy.demo",
    name: "Avery Holt",
    city: "Ottawa",
    lat: 41.3456,
    lng: -88.8426,
    radius: 40,
    rate: 8500,
    skills: ALL_SERVICES,
    certifications: ["ASE A5"],
    tools: "Brake tools, scan tool, jump pack",
    vehicle: "2019 Ford Transit",
    bio: "Illinois Valley coverage around Ottawa and Pontiac.",
    status: "approved",
    rating: 4.6,
    reviews: 11,
    jobs: 34,
  },
  {
    id: "11111111-1111-4111-8111-111111111217",
    email: "jamie@zippy.demo",
    name: "Jamie Ortiz",
    city: "Mount Vernon",
    lat: 38.3173,
    lng: -88.9031,
    radius: 40,
    rate: 8200,
    skills: ALL_SERVICES,
    certifications: ["ASE A4", "ASE Brakes"],
    tools: "Brake kit, scan tool, battery tester",
    vehicle: "2018 Chevy Express",
    bio: "Southern Illinois calls around Mount Vernon, Centralia, and Salem.",
    status: "approved",
    rating: 4.7,
    reviews: 15,
    jobs: 42,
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
    await ensureFleet();
    await ensureInsurer();
    await ensureIllinoisMechanics();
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
    await insertSeedMechanic(mechanic, demoHash);
  }

  await seedSampleJobs();
  await query(
    "insert into app_meta (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value",
    ["seed_v1", "done"],
  );
  await ensureDealership();
  await ensureFleet();
  await ensureInsurer();
  await ensureIllinoisMechanics();
}

async function ensureIllinoisMechanics(): Promise<void> {
  const demoHash = await hashPassword(DEMO_PASSWORD);
  for (const mechanic of ILLINOIS_MECHANICS) {
    await insertSeedMechanic(mechanic, demoHash);
  }
}

async function insertSeedMechanic(mechanic: SeedMechanic, demoHash: string): Promise<void> {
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
        [crypto.randomUUID(), sample.id, sample.status, "Sample job for the Illinois demo.", sample.mechanic.id],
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

const DEFAULT_ADMIN_EMAIL = "zippymobilemechanicowner@gmail.com";

async function ensureAdmin(): Promise<void> {
  const email = (process.env.ADMIN_EMAIL?.trim() || DEFAULT_ADMIN_EMAIL).toLowerCase();
  const password = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (password && (password.length < 8 || password.length > 128)) {
    console.warn("Zippy Mechanics: ADMIN_PASSWORD must be 8 to 128 characters. The owner password was not changed.");
  }
  const usablePassword = password.length >= 8 && password.length <= 128 ? password : "";

  const owner = await query<{ id: string; email: string }>("select id, email from users where id = $1", [ADMIN_ID]);
  const taken = await query<{ id: string }>("select id from users where email = $1", [email]);
  if (taken[0] && taken[0].id !== ADMIN_ID) {
    console.warn("Zippy Mechanics: ADMIN_EMAIL is already used by another account. The owner email was not changed.");
    return;
  }

  if (!owner[0]) {
    if (!usablePassword) {
      console.warn("Zippy Mechanics: ADMIN_PASSWORD is not set, so the owner admin account was not created.");
      return;
    }
    const hash = await hashPassword(usablePassword);
    await query(
      `insert into users (id, email, password_hash, name, role, phone)
       values ($1, $2, $3, $4, 'admin', '')`,
      [ADMIN_ID, email, hash, "Michael"],
    );
    return;
  }

  if (owner[0].email !== email) {
    await query("update users set email = $1, role = 'admin', name = 'Michael' where id = $2", [email, ADMIN_ID]);
  }
  if (usablePassword) {
    const hash = await hashPassword(usablePassword);
    await query("update users set password_hash = $1, role = 'admin', name = 'Michael' where id = $2", [hash, ADMIN_ID]);
  }
}

const FLEET_ID = "22222222-2222-4222-8222-222222222203";

/** Demo fleet owner with a few vehicles. Runs on every boot so existing databases get it too. */
async function ensureFleet(): Promise<void> {
  const demoHash = await hashPassword(DEMO_PASSWORD);
  await query(
    `insert into users (id, email, password_hash, name, role, phone)
     values ($1, $2, $3, $4, 'fleet', $5)
     on conflict (email) do nothing`,
    [FLEET_ID, "fleet@zippy.demo", demoHash, "Sam Ortega", "847-555-0177"],
  );
  const users = await query<{ id: string }>("select id from users where email = $1", ["fleet@zippy.demo"]);
  const userId = users[0]?.id;
  if (!userId) return;
  await query(
    `insert into fleet_profiles (user_id, company_name, contact_name, fleet_size, city, lat, lng)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (user_id) do nothing`,
    [userId, "Lakefront Delivery Co.", "Sam Ortega", 6, "Libertyville", 42.2831, -87.9531],
  );
  const vehicles = [
    ["55555555-5555-4555-8555-555555555501", 2020, "Ford", "Transit", "LD-01", "FL3 2201", 48210],
    ["55555555-5555-4555-8555-555555555502", 2019, "Chevrolet", "Express 2500", "LD-02", "FL3 2202", 76340],
    ["55555555-5555-4555-8555-555555555503", 2022, "Ram", "ProMaster 1500", "LD-03", "FL3 2203", 21980],
    ["55555555-5555-4555-8555-555555555504", 2018, "Ford", "F-250", "LD-04", "FL3 2204", 98115],
  ];
  for (const [id, year, make, model, unit, plate, mileage] of vehicles) {
    await query(
      `insert into fleet_vehicles (id, owner_id, vehicle_year, vehicle_make, vehicle_model, unit_number, plate, mileage)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (id) do nothing`,
      [id, userId, year, make, model, unit, plate, mileage],
    );
  }
}

const INSURER_ID = "22222222-2222-4222-8222-222222222204";

/** Demo insurance adjuster account. Runs on every boot so existing databases get it too. */
async function ensureInsurer(): Promise<void> {
  const demoHash = await hashPassword(DEMO_PASSWORD);
  await query(
    `insert into users (id, email, password_hash, name, role, phone)
     values ($1, $2, $3, $4, 'insurer', $5)
     on conflict (email) do nothing`,
    [INSURER_ID, "insurer@zippy.demo", demoHash, "Taylor Brooks", "312-555-0164"],
  );
  const users = await query<{ id: string }>("select id from users where email = $1", ["insurer@zippy.demo"]);
  const userId = users[0]?.id;
  if (!userId) return;
  await query(
    `insert into insurer_profiles (user_id, company_name, adjuster_name, phone)
     values ($1, $2, $3, $4)
     on conflict (user_id) do nothing`,
    [userId, "Prairie State Mutual", "Taylor Brooks", "312-555-0164"],
  );
}
