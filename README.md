# Zippy Mechanics

Mobile-first marketplace for Lake County, Illinois. Customers book independent mobile mechanics who come to the car. Mechanics sign up as 1099 contractors.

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

The owner admin account is `michael@zippymechanics.local`. Its password is not stored in the repo. On a local start it is generated into `.data/admin-password`. For a hosted app, set the `ADMIN_PASSWORD` secret, and optionally `ADMIN_EMAIL`.

## What is mocked

Payments are mock authorizations only. The W-9 step stores a placeholder and a mock last four. It does not collect a real Social Security number. Background checks are status labels until a real screening vendor is connected.
