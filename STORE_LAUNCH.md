# Zippy Mechanics store launch checklist

Sign in to Google Play Console as `zippymobilemechanicowner@gmail.com`. That account is a **personal** developer account, so production stays locked until a closed test has at least **12 opted-in testers for 14 consecutive days**. Closed testing is the first Play path. Internal testing does not satisfy this requirement.

The Play Console app was created as **Zippy Mobile Mechainc**. The phone app and package still say Zippy Mechanics, package `com.zippymechanics.app`. If the store title is missing the second "i", change it to **Zippy Mobile Mechanic** before sending tester invites, so the name on the listing matches the invite.

The signed upload bundle is `android/app/build/outputs/bundle/release/app-release.aab`.

The public website is live at https://zippy-mechanics-z0kv.onrender.com. The Android and iOS apps load that address directly (`server.url` in `capacitor.config.ts`, set by `npx cap sync`), so testers do not type a server address. Because the webview's origin is the live HTTPS site, the login cookie (`zippy_session`, `Secure; HttpOnly; SameSite=Lax`) is first-party and keeps users signed in. If the live site cannot be reached, the app shows a bundled black-and-gold offline page with a Try again button.

iOS still needs a Mac worker and Michael's Apple Developer account. This Linux environment prepared the Xcode project only.

## Primary path: Google Play closed testing

1. Sign in at [Play Console](https://play.google.com/console) with `zippymobilemechanicowner@gmail.com` and open **Zippy Mobile Mechainc**. If the title should read Zippy Mobile Mechanic, fix the store listing name first.
2. Set the default language to English (United States). Choose app, free, and the declarations that match the drafts below.
3. Upload the store listing from `store/play/`:
   - App icon: `store/play/icon-512.png`
   - Feature graphic: `store/play/feature-graphic-1024x500.png`
   - Phone screenshots: `store/play/screenshots/`
   - Short and full description below
4. Complete App content:
   - Privacy policy URL: https://zippy-mechanics-z0kv.onrender.com/privacy
   - Account deletion URL (Data safety > Data deletion): https://zippy-mechanics-z0kv.onrender.com/delete-account
   - Ads: No
   - App access: provide the demo login below
   - Content rating questionnaire: use the draft below
   - Target audience: 18 and over
   - Data safety: use the draft below
   - Government apps: No
   - Financial features: the current preview records payments and does not move real money. Answer from the live payment setup at submission time.
5. Finish the rest of the app setup Play Console requires before a closed release can be reviewed: store listing, content rating, target audience, data safety, and the privacy policy.
6. Open **Test and release > Testing > Closed testing**. Create a closed track named `Closed test`.
7. Create an email list and add at least 12 tester Gmail addresses. Invited is not the same as opted in. Michael's developer account does not count toward the 12 unless that same Google account also opts in as a tester, and Play still needs 12 opted-in testers.
8. Create a closed-testing release, upload `app-release.aab`, and send it for review. Wait until Play shows the release as available to testers.
9. Copy the closed-test opt-in link from the closed track. It looks like `https://play.google.com/apps/testing/com.zippymechanics.app`.
10. Send the invite message below. Each tester must open the link on the Android phone that uses the invited Google account, tap **Become a tester**, then install from Google Play.
11. Keep at least 12 testers opted in continuously for 14 consecutive days. A tester who leaves and rejoins starts that person's 14 days over. If the opted-in count drops below 12, the clock can reset.
12. After 14 days, open the Play Console dashboard and apply for production access. Answer the questions about the closed test, the app, and production readiness.
13. Only after Google grants production access, promote the tested release to production.

### Tester invite Michael can send

Subject: You're invited to try Zippy Mobile Mechanic on Android

Hi,

I'm testing Zippy Mobile Mechanic, an Android app for booking a mobile mechanic in Illinois. Google needs a small group of testers before the app can go public, and I'd be grateful if you joined.

Please use the Google account that is signed in on your Android phone. That email also needs to be on my tester list.

1. Open this link on the phone: [paste the closed-test opt-in link from Play Console]
2. Tap Become a tester.
3. On the same page, open the Google Play link and install the app.
4. Please stay opted in for 14 days. You can open the app anytime. You do not need to use it every day. If you leave the test, the 14 days start over.

If Play says the app is not available, reply to me and I'll check that your email is on the list.

Thank you,
Michael

## Upload key

The Play upload keystore is not in git.

The earlier upload key was made on a temporary build machine and is not on this computer, so a new upload key was generated on Dec 21, 2026. No build has been uploaded to Play yet, so this key can be the upload key.

- Keystore: `/workspace/zippy-secrets/zippy-upload.jks` (outside the repo, mode 600)
- Passwords: `/workspace/zippy-secrets/zippy-upload-keystore.txt` (mode 600)
- Alias: `zippy-upload`
- SHA-256: `08:92:6C:FA:3D:6B:6C:D1:8B:1A:11:28:2D:00:E8:64:09:96:8B:C1:4A:6E:DA:7E:39:2A:0A:5F:13:15:6D:36`

The Gradle signing file `android/keystore.properties` points at that keystore and is gitignored. A copy of the signed bundle is at `/workspace/zippy-android-build/zippy-mechanics-release.aab`.

Michael should copy both files into his password manager or an encrypted drive, keep a second offline copy, and never email them or put them in the repo. If the upload key is lost, Play App Signing can reset it, but only after Google verifies the account. Losing the key delays every later update.

## Play listing copy

**App name:** Zippy Mobile Mechanic

**Short description** (80 characters max), also in `store/play/short-description.txt`:

Mobile mechanics who come to you anywhere in Illinois. We come to you.

**Full description** (4000 characters max), also in `store/play/full-description.txt`:

Zippy Mobile Mechanic sends an independent mobile mechanic to your driveway, workplace, or lot anywhere in Illinois. We come to you.

Tell us the car and the trouble. Use your location or pick an Illinois town. See nearby mechanics, compare the quote, and book a visit. Track the job from requested to completed.

WHAT YOU CAN DO WITH ZIPPY

- Drivers: book oil changes, brakes, batteries, diagnostics, and more at your location.
- Emergency roadside: flat $149 help for a spare tire change, jump start, battery replacement, or gas delivery, with 5 gallons of gas included free. A new battery is charged separately at its price. No account needed.
- Fleet owners: keep your vehicles on file and request service for several vehicles at once from a fleet desk.
- Dealerships: request a mechanic for stock vehicles and track each lot visit.
- Dealerships hiring full-time technicians: $1,000 per month Zippy service fee plus at least $50 per hour for each technician, minimum 2 technicians.
- Insurance companies: request claim photo inspections. A mechanic photographs the vehicle, and you get the photos and a downloadable report.
- Mechanics: join as an independent 1099 contractor and set your own rate, hours, and service area.
- Dealership techs: already a mechanic at a dealership? Apply to pick up side jobs on your evenings, weekends, or days off.

Drivers can add a $199 monthly plan that covers up to $500 of labor per month. The customer pays any labor above $500 that month. Travel and parts are extra.

Pay by Zelle or Cash App from the payment screen.

You can delete your account anytime in the app or at zippy-mechanics-z0kv.onrender.com/delete-account.

**Category:** Auto & Vehicles

**Contact email:** zippymobilemechanicowner@gmail.com

**Demo login for review:** `maya@zippy.demo` / `ZippyDemo-2026`

## Content rating draft

Answer the IARC questionnaire as:

- Violence: No
- Fear: No
- Sexuality: No
- Gambling: No
- Language: No
- Controlled substances: No
- User interaction: users can communicate through job details and visit updates. There is no public chat or social feed.
- Shares location: Yes, approximate and precise location, only to find nearby mechanics, and only after permission
- Digital purchases: Yes, if the $199 membership or visit payment is offered in the submitted build. The current preview records card, Zelle, and Cash App confirmations and does not move real money.
- Unrestricted internet: Yes, the app loads the Zippy server
- Expected rating: Everyone, or the equivalent Play rating after the questionnaire. Confirm the final rating in Play Console.

## Data safety draft

Data collected:

- Name, email, phone number, and password: account creation and login. Required. Not sold.
- Precise location: optional, used to pick the nearest Illinois town and find nearby mechanics. Collected only after permission. Not sold.
- Vehicle, problem description, visit address or town, stock number for dealerships: needed to book and complete a job. Not sold.
- Payment status and payment method label: needed to confirm a visit. Card numbers are not stored in the preview. Not sold.
- Ratings and job history: needed to show completed work. Not sold.
- Device push token: optional, used for job-status notifications. Not sold.

Data is encrypted in transit when the app uses the HTTPS server. Users can request deletion in the app from Account and deletion.

Data is not sold. Data is not used for advertising.

Location, notifications, and account data are not required to browse the landing page. An account is required to book.

## What Michael still needs to provide

1. Apple Developer Program enrollment, $99 per year, when he wants the iOS app.
2. Nothing for the server URL: the apps now load https://zippy-mechanics-z0kv.onrender.com.
3. At least 12 tester Gmail addresses, plus the opt-in link from Play Console pasted into the invite.
4. Confirmation of the store title. The Play Console app was created as Zippy Mobile Mechainc. Use Zippy Mobile Mechanic unless that spelling was intentional.
5. Firebase `google-services.json` and `FCM_SERVER_KEY` before push notifications can actually arrive. The committed `google-services.json` is a stub.
6. Counsel review of the privacy policy, terms, 1099 contractor terms, payments, taxes, and the $199 membership.
7. Optional: retake store screenshots from a real phone running the closed-test build. The current ones in `store/play/screenshots/` are from the live site in the black-and-gold theme at phone size.

## iOS, later

```bash
npx cap sync ios
npx cap open ios
```

Archive in Xcode with Michael's Apple Developer team. Bundle id: `com.zippymechanics.app`.

## Rebuild the signed Android bundle

```bash
npx cap sync android
cd android && ./gradlew bundleRelease
```

The signing files must stay in `.data/` and `android/keystore.properties`. Both are gitignored.
