# Zippy Mechanics store launch checklist

Sign in to Google Play Console as `zippymobilemechanicowner@gmail.com`. That account is a **personal** developer account, so production stays locked until a closed test has at least **12 opted-in testers for 14 consecutive days**. Closed testing is the first Play path. Internal testing does not satisfy this requirement.

The Play Console app was created as **Zippy Mobile Mechainc**. The phone app and package still say Zippy Mechanics, package `com.zippymechanics.app`. If the store title is missing the second "i", change it to **Zippy Mobile Mechanic** before sending tester invites, so the name on the listing matches the invite.

The signed upload bundle is `android/app/build/outputs/bundle/release/app-release.aab`.

The public website is not published yet. The Android app asks for the Zippy server address on first launch. Testers cannot book a real visit until that HTTPS server exists. Do not give testers `http://127.0.0.1:3000`.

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
   - Privacy policy URL, once the public site exists: `/privacy`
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

- Keystore: `/agent/repos/tmp-9f6ea38e8c4de7a7/.data/zippy-upload.jks`
- Passwords: `/agent/repos/tmp-9f6ea38e8c4de7a7/.data/zippy-upload-keystore.txt`
- Alias: `zippy-upload`
- SHA-256: `4D:F6:47:4B:F9:E8:CC:A5:F2:30:39:7D:B0:56:2A:69:5B:C9:38:A8:4B:7C:DD:C5:41:BF:0A:59:55:FF:2C:87`

Michael should copy both files into his password manager or an encrypted drive, keep a second offline copy, and never email them or put them in the repo. If the upload key is lost, Play App Signing can reset it, but only after Google verifies the account. Losing the key delays every later update.

## Play listing copy

**App name:** Zippy Mobile Mechanic

**Short description** (80 characters max):

Book a mobile mechanic who comes to you anywhere in Illinois.

**Full description:**

Zippy Mobile Mechanic sends an independent mobile mechanic to your driveway, workplace, or dealership lot anywhere in Illinois.

Tell us the car and the trouble. Use your location or search for an Illinois town. See nearby mechanics, compare the quote, and book a visit. Track the job from requested to completed.

Drivers can add a $199 monthly plan that covers labor. Travel and parts stay on the visit quote. Dealerships can request a mechanic for a stock vehicle and track the lot visit. Mechanics join as independent 1099 contractors and set their own rate, hours, and service area.

You can delete your account in the app.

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
2. The public HTTPS server URL, entered in the app or set as `CAPACITOR_SERVER_URL` before `npx cap sync`.
3. At least 12 tester Gmail addresses, plus the opt-in link from Play Console pasted into the invite.
4. Confirmation of the store title. The Play Console app was created as Zippy Mobile Mechainc. Use Zippy Mobile Mechanic unless that spelling was intentional.
5. Firebase `google-services.json` and `FCM_SERVER_KEY` before push notifications can actually arrive. The committed `google-services.json` is a stub.
6. Counsel review of the privacy policy, terms, 1099 contractor terms, payments, taxes, and the $199 membership.
7. Final screenshots from the closed-test build after the public server is live. The current shots are drafts from the local app.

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
