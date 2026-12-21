# Zippy Mechanics

Mobile-first marketplace for Illinois. Customers book independent mobile mechanics who come to the car. Mechanics sign up as 1099 contractors.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Without `DATABASE_URL`, the app stores data in `.data/pglite`. With `DATABASE_URL`, it uses Postgres. `cursor-app.json` asks the host for managed Postgres, and `migrations/` holds the schema.

## Demo accounts

Sample customer and mechanic logins use the password `ZippyDemo-2026`:

- Customer: `maya@zippy.demo`
- Mechanic: `luis@zippy.demo`
- Pending mechanic, for the admin queue: `dana@zippy.demo`

The owner admin account uses `ADMIN_EMAIL`, which defaults to `zippymobilemechanicowner@gmail.com`. The password comes only from the `ADMIN_PASSWORD` environment variable. It is not generated, not stored in the repo, and not written to a local file. Set `ADMIN_PASSWORD` before starting the app locally, and set the same variable on the Render service. Changing `ADMIN_PASSWORD` and restarting updates the owner login.

## What is mocked

Payments are mock authorizations only. The W-9 step stores a placeholder and a mock last four. It does not collect a real Social Security number. Background checks are status labels until a real screening vendor is connected.

## Store launch

Play Console, the signed Android bundle, and the closed-testing steps are in `STORE_LAUNCH.md`.
