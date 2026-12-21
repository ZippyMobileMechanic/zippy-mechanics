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

The owner admin account uses `ADMIN_EMAIL`, which defaults to `zippymobilemechanicowner@gmail.com`. The password comes only from the `ADMIN_PASSWORD` environment variable. It is not stored in the repo. On Render, the Blueprint generates `ADMIN_PASSWORD` and `SESSION_SECRET`. Michael can read `ADMIN_PASSWORD` in the Render Dashboard under the web service Environment page. Changing `ADMIN_PASSWORD` and restarting updates the owner login.

## Render

`render.yaml` defines the public web service and Postgres database. The start command runs migrations, and the first database request seeds the demo accounts. Demo logins use `@zippy.demo` addresses and are labeled on the login page and on each demo desk. Zelle and Cash App stay on the confirm flow with the placeholder handles `payments@zippymechanics.local` and `$ZippyMechanics`.

## What is mocked

Payments are mock authorizations only. The W-9 step stores a placeholder and a mock last four. It does not collect a real Social Security number. Background checks are status labels until a real screening vendor is connected.

## Store launch

Play Console, the signed Android bundle, and the closed-testing steps are in `STORE_LAUNCH.md`.
