# JB_Advert_link

A mobile-first video platform for companies to post campaigns and viewers to build completed-view totals toward free services.

## What is included

- Next.js 14, TypeScript and Tailwind CSS responsive web app.
- Firebase Authentication (email/password), Firestore and Storage.
- Customer, company and admin dashboards.
- Company video upload, audience selection, quiz setup and Paynow hosted checkout.
- Firebase Cloud Functions for Paynow payment checks, watch-session validation, view records, legacy balance operations and admin actions.
- Firestore and Storage security rules and Firestore query indexes.
- Sample campus events and student shop listings. These are local sample listings, not live event bookings or verified sellers.

Customer-facing dashboards show view milestones and free-service request links. The existing Cloud Functions still update wallet balances and retain withdrawal operations; this interface rebuild does not convert the backend to a service-only model. Likes, followers, referral clicks and service fulfillment are not tracked automatically.

## Requirements

- Node.js 20 or newer and npm.
- A Firebase project with the Blaze plan (Cloud Functions and external payment processing require billing).
- A Paynow merchant account and integration credentials for campaign payments.

## Run locally

1. Install the web app packages:

   ```bash
   npm install
   ```

2. Copy `.env.local.example` to `.env.local` and fill in the web app values from **Firebase Console → Project settings → Your apps**.
3. In Firebase Console, enable **Email/Password** in Authentication and configure the app's authorized domains.
4. Start the website:

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`.

The website can start without Firebase keys, but account and campaign features require a configured Firebase project.

## Install on a phone or computer

JB Advert Link is one installable web app with separate Customer, Company and Admin sign-in shortcuts. After deploying it to an HTTPS web host, open its website in a supported browser and choose **Install app** (Chrome/Edge) or **Add to Home Screen** (Safari on iPhone/iPad). The installed app menu includes labeled shortcuts for each account type. Users still sign in with their own account, and the app only grants access to the matching role.

GitHub stores the source code; it does not itself produce Android APKs or host this app. GitHub Pages is not suitable for this project because it uses Next.js server routes and Firebase-backed features. Deploy the web app to a Next.js-compatible host, configure its Firebase environment variables and domain, then install it from that HTTPS address. This is a web app installation, not a native app-store package.

## Configure and deploy Firebase

1. Install the Firebase CLI and sign in:

   ```bash
   npm install --global firebase-tools
   firebase login
   firebase use --add
   ```

2. Deploy Firestore rules and indexes. These rules allow the verified admin account to create its own admin profile without a Cloud Function:

   ```bash
   firebase deploy --only firestore:rules,firestore:indexes --project nust-earn
   ```

3. Before deploying Storage rules, initialize a Storage bucket in Firebase Console → Storage, then run:

   ```bash
   firebase deploy --only storage --project nust-earn
   ```

4. Create `njabulosibanda2004@gmail.com` as an Email/Password account in Firebase Authentication and verify the address. On first login, the app creates the admin profile; Firestore rules authorize admin access only for this verified email.

In local development, this verified admin can use the Company dashboard's test mode to save a no-payment campaign for admin review. Test mode skips Firebase Storage and uses a placeholder video; approved test campaigns are marked clearly and never issue student rewards. Regular company accounts still upload to Storage and require Paynow.

Cloud Functions, including video rewards and withdrawals, require the Blaze plan. If using Blaze, install and build the functions:

   ```bash
   npm --prefix functions install
   npm run functions:build
   ```

Set the Paynow integration secrets. These values belong only in Firebase Secret Manager, never in `.env.local` or client code:

   ```bash
   firebase functions:secrets:set PAYNOW_INTEGRATION_ID
   firebase functions:secrets:set PAYNOW_INTEGRATION_KEY
   ```

Then deploy the callable functions:

   ```bash
   firebase deploy --only functions --project nust-earn
   ```

The Next.js website does not currently have a Firebase Hosting target configured; deploy the web app separately to your chosen hosting provider.

If the admin account is not verified yet, the first login sends a verification email; verify the address and log in again.

Companies complete package payments through Paynow. An admin must still approve each paid video before it appears in the selected audience feed. Withdrawals reserve the requested wallet amount; rejecting a request refunds it, and an approved request can be marked paid after the EcoCash transfer is completed manually.

## Account and reward protections

- Customers can register with any email address and a password; no student ID, school check or email verification is required.
- Active customers can view approved campaigns targeted to either existing company audience and earn once per eligible video.
- Company uploads and admin review retain the existing payment and approval flow.
- A server-side transaction records each reward once per user/video, checks role, approval and paid-view limits, and updates the wallet together.
- Playback sessions are checked server-side for elapsed viewing progress before a reward can be claimed. Browser download/seek controls add friction, but no ordinary web video player can prevent screen recording or guarantee against a modified client.
- Withdrawal amounts are checked and reserved server-side; only the admin callable can approve, reject or mark a request paid.

## Before launch

Replace the sample event and product listings with verified listings, configure Firebase Auth/Firestore/Storage/Functions and Paynow for the production domain, and test EcoCash payment and withdrawal operations with real merchant accounts. Firebase client configuration values are project identifiers, not server secrets; Paynow credentials must remain in Secret Manager.
