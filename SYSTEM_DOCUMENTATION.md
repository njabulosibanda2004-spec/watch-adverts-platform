# JB_Advert_link — System Documentation

**Document type:** Technical system documentation  
**Project:** JB_Advert_link Video Platform  
**Application version:** 1.0.0  
**Last updated:** 2026-11-23

## 1. Purpose

JB_Advert_link is a mobile-first video platform where companies post campaigns and viewers build validated view totals toward free services. The platform supports:

- Customer accounts
- Student accounts
- FORM56 accounts
- Company accounts
- Verified administrator accounts
- Campaign payments through Paynow
- Viewing-session validation
- One validated completion per user per approved video
- View-based free-service milestone requests
- Campus events and a student marketplace

The platform is intended for customers in the supported audiences and companies that create sponsored campaigns.

## 2. System Summary

| Component | Technology |
|---|---|
| Web framework | Next.js 14 |
| Frontend | React 18 and TypeScript |
| Styling | Tailwind CSS with a shared dark, glass-inspired design system |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| File storage | Firebase Storage and local Next.js file uploads |
| Serverless backend | Firebase Cloud Functions |
| Payment provider | Paynow |
| Payout method | EcoCash, processed manually |
| Supported runtime | Node.js 20 or newer |

### User interface

The shared visual system uses a dark background with pink, purple and cyan accents, glass-like surfaces, responsive layouts and reduced-motion support. Global styles and reusable layout/navigation components are in `app/globals.css`, `components/page-frame.tsx` and `components/app-header.tsx`. The JB gradient/link mark is an SVG approximation because the supplied raster logo was not present in the workspace; `app/icon.svg` is used by the header and as the favicon. Customer video feeds use responsive campaign cards and an intersection-observer loader that progressively renders batches from the campaigns returned by the existing Firestore queries. Customer views are counted from completed video records; likes, followers and referral clicks are not tracked.

The interface rebuild did not replace the legacy reward backend. `earnFromVideo` still updates wallet balances and the withdrawal functions remain deployed; customer dashboards no longer expose those screens. Eligible service requests open an email to the administrator for manual review.

The customer view total counts unique completed-video records for the signed-in user. `Total Videos` is the number of eligible campaigns currently loaded for that user's feed. Likes and followers show as not tracked. Company campaign totals sum `videos.viewsUsed`; link-click counts are not tracked, and social share actions share the campaign video URL. Admin all-time views sum `viewsUsed`; top customer counts come from completed-video records. Free-service thresholds are defined in `lib/free-services.ts`.

## 3. High-Level Architecture

```mermaid
flowchart LR
    Browser[User Browser] --> Web[Next.js Web Application]
    Web --> Auth[Firebase Authentication]
    Web --> Firestore[Cloud Firestore]
    Web --> Storage[Firebase Storage]
    Web --> Functions[Firebase Cloud Functions]
    Web --> UploadAPI[Next.js Upload API]
    UploadAPI --> LocalFiles[public/uploads]
    Functions --> Paynow[Paynow]
    Functions --> Firestore
```

### Request flows

1. The browser loads an App Router page.
2. Firebase Authentication identifies the signed-in user.
3. `AuthProvider` loads the user's profile from the `users` Firestore collection.
4. `RoleGuard` determines whether the user may access the requested dashboard.
5. Firestore stores application data, subject to Firestore security rules.
6. Firebase callable functions perform sensitive operations that must not rely on browser-only checks.
7. Paynow is used for company campaign payments.
8. Uploaded videos are stored either in Firebase Storage or in the local `public/uploads` directory.

## 4. Project Structure

```text
WATCH TO EARN PLATFORM/
├── app/
│   ├── api/
│   │   └── upload/
│   │       └── route.ts
│   ├── dashboard/
│   │   ├── admin/
│   │   │   └── page.tsx
│   │   ├── company/
│   │   │   └── page.tsx
│   │   ├── form56/
│   │   │   └── page.tsx
│   │   └── nust/
│   │       └── page.tsx
│   ├── events/
│   │   └── page.tsx
│   ├── login/
│   │   └── page.tsx
│   ├── shops/
│   │   └── page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── app-header.tsx
│   ├── balance-card.tsx
│   ├── notice.tsx
│   ├── page-frame.tsx
│   ├── role-guard.tsx
│   ├── section-heading.tsx
│   ├── video-card.tsx
│   └── wallet-panel.tsx
├── lib/
│   ├── auth-context.tsx
│   ├── demo-data.ts
│   ├── firebase.ts
│   ├── format.ts
│   └── types.ts
├── functions/
│   ├── index.ts
│   ├── package.json
│   └── tsconfig.json
├── public/
│   └── uploads/
├── .env.local.example
├── firebase.json
├── firestore.indexes.json
├── firestore.rules
├── storage.rules
├── next.config.mjs
├── package.json
├── tailwind.config.ts
└── README.md
```

## 5. Main Application Pages

| Route | File | Purpose |
|---|---|---|
| `/` | `app/page.tsx` | Public landing page and account selection |
| `/login` | `app/login/page.tsx` | Registration and login |
| `/dashboard/nust` | `app/dashboard/nust/page.tsx` | Student and customer dashboard |
| `/dashboard/form56` | `app/dashboard/form56/page.tsx` | FORM56 account dashboard |
| `/dashboard/company` | `app/dashboard/company/page.tsx` | Company campaigns, uploads and payments |
| `/dashboard/admin` | `app/dashboard/admin/page.tsx` | Campaign, user and withdrawal administration |
| `/events` | `app/events/page.tsx` | Campus event listings and bookings |
| `/shops` | `app/shops/page.tsx` | Student marketplace |

## 6. Shared Frontend Modules

| Module | Responsibility |
|---|---|
| `lib/firebase.ts` | Initializes Firebase client services |
| `lib/auth-context.tsx` | Tracks authentication state and the signed-in user's Firestore profile |
| `lib/types.ts` | Defines roles and application data structures |
| `lib/format.ts` | Provides display formatting helpers |
| `lib/demo-data.ts` | Provides sample events and marketplace data |
| `components/role-guard.tsx` | Restricts pages according to role and verification status |
| `components/page-frame.tsx` | Provides the common page layout |
| `components/app-header.tsx` | Provides common navigation and account controls |

## 7. User Roles

Roles are defined in `lib/types.ts`.

| Role | Access |
|---|---|
| `customer` | Watches eligible approved campaigns and requests withdrawals |
| `nust_student` | Watches student-targeted or general campaigns and uses student-only features |
| `form56` | Watches approved campaigns targeted to the FORM56 audience |
| `company` | Creates campaigns and starts package payments |
| `admin` | Approves campaigns, manages users and processes withdrawal requests |

### Verification rules

- A student profile begins with `verificationStatus: "pending"`.
- A verified institutional email is required for automatic student activation.
- Customer and other non-student roles use active verification status.
- `RoleGuard` blocks student dashboards until the account is active.

## 8. Authentication and Profile Lifecycle

`lib/auth-context.tsx`:

1. Initializes Firebase Authentication.
2. Uses `onAuthStateChanged` to detect sign-in and sign-out.
3. Loads `users/{uid}` with a Firestore snapshot listener.
4. Exposes `user`, `profile`, `loading`, `reloadProfile`, and `logout`.
5. Keeps profile state synchronized while the user is signed in.

The profile document is created during registration and contains the following primary fields:

- `uid`
- `role`
- `name`
- `phone`
- `email`
- `schoolOrStudentId`
- `balance`
- `verificationStatus`

## 9. Firestore Data Model

### 9.1 `users/{uid}`

Stores account profiles and wallet balances.

| Field | Type | Description |
|---|---|---|
| `uid` | string | Firebase Authentication UID |
| `role` | string | User role |
| `name` | string | Display name |
| `phone` | string | Contact phone number |
| `email` | string | Account email |
| `schoolOrStudentId` | string | Student or organization identifier |
| `balance` | number | Available wallet balance |
| `verificationStatus` | string | `pending` or `active` |

### 9.2 `videos/{videoId}`

Stores campaign data.

| Field | Type | Description |
|---|---|---|
| `companyId` | string | Company owner UID |
| `companyName` | string | Company display name |
| `title` | string | Campaign title |
| `videoUrl` | string | Local path or storage URL |
| `durationSeconds` | number | Verified video duration |
| `targetAudience` | string | `all_customers`, `nust_student`, or `form56` |
| `visibleToCustomer` | boolean | Whether general customers can see the campaign |
| `quizQuestion` | string | Quiz prompt |
| `optionA` | string | First quiz answer |
| `optionB` | string | Second quiz answer |
| `optionC` | string | Third quiz answer |
| `correctAnswer` | string | `A`, `B`, or `C` |
| `totalViewsPaid` | number | Purchased paid view limit |
| `requestedViews` | number | Package view quantity |
| `viewsUsed` | number | Number of paid views used |
| `status` | string | `pending_payment`, `pending`, `approved`, or `rejected` |
| `paymentStatus` | string | `pending`, `paid`, `test`, or `test - no payment` |
| `pricePaid` | number | Campaign package price |
| `ecocashNumber` | string | Associated payment or test identifier |

### 9.3 `earnings/{uid_videoId}`

Records an earned reward. The document ID combines the user UID and video ID so that each reward is uniquely attributable to one user and one video.

Typical fields:

- `userId`
- `videoId`
- `videoTitle`
- `amount`
- `createdAt`

### 9.4 `watchSessions/{uid_videoId}`

Stores server-checked playback progress.

Typical fields:

- `userId`
- `videoId`
- `durationSeconds`
- `lastCurrentTime`
- `watchedSeconds`
- `heartbeatAt`
- `completed`

### 9.5 `withdrawals/{withdrawalId}`

Stores wallet withdrawal requests.

| Field | Type | Description |
|---|---|---|
| `userId` | string | Customer UID |
| `userName` | string | Optional requester name |
| `phone` | string | EcoCash number |
| `amount` | number | Requested USD amount |
| `status` | string | `pending`, `approved`, or `paid` |
| `createdAt` | number | Request creation timestamp |

### 9.6 `payments/{paymentId}`

Stores company campaign payment information. Direct client writes are disabled; payment records are maintained by backend functions or controlled server-side operations.

### 9.7 `events/{eventId}`

Stores event title, date, venue, price and description.

### 9.8 `eventBookings/{bookingId}`

Stores a student's booking for an event.

### 9.9 `products/{productId}`

Stores student marketplace listings.

## 10. Security Rules

Security rules are defined in:

- `firestore.rules`
- `storage.rules`

### Firestore protections

- Users can read their own profile.
- Admin can read and manage users.
- Profile creation validates the initial role and balance.
- Only the verified admin email may perform administrator operations.
- Video read access is limited to owners, admins and eligible approved audiences.
- Direct writes to earnings and payment collections are disabled.
- Direct withdrawal creation is disabled; withdrawals must use callable functions.
- Student and marketplace operations require the expected role.
- Test campaigns are subject to strict campaign-field validation.

### Verified administrator

The admin email is configured in both backend code and Firestore rules. Admin access requires:

1. Firebase Authentication.
2. The exact configured email.
3. A verified email claim.

### Storage rules

Storage access is protected by `storage.rules`. Production file operations should be reviewed together with the active Firebase Storage bucket configuration.

## 11. Video Upload API

The API route is `app/api/upload/route.ts`.

### Endpoint

```text
POST /api/upload
```

### Authentication

The request must contain:

```text
Authorization: Bearer <Firebase ID Token>
```

The route verifies the token using Firebase Admin before accepting the file.

### Validation steps

1. Confirm `NEXT_PUBLIC_FIREBASE_PROJECT_ID` is configured.
2. Require a bearer Firebase ID token.
3. Verify the token.
4. Limit the request to less than 51 MB.
5. Require multipart form data.
6. Require a field named `file`.
7. Require an `.mp4` filename.
8. Require file size below 50 MB.
9. Validate an MP4 signature by checking for `ftyp`.
10. Generate a unique UUID filename.
11. Save it exclusively using `wx` write mode.
12. Return the public URL.

### Success response

```json
{
  "url": "/uploads/<uuid>.mp4"
}
```

### Error status codes

| Status | Meaning |
|---|---|
| `400` | Invalid form data, missing file or invalid MP4 |
| `401` | Missing or invalid Firebase session |
| `413` | File too large |
| `500` | Firebase configuration or server write failure |

## 12. Firebase Cloud Functions

Functions are implemented in `functions/index.ts` and build to the `functions/lib` directory.

| Function | Purpose |
|---|---|
| `activateVerifiedStudent` | Activates an eligible verified student account |
| `startVideoWatch` | Creates or reuses a validated watch session |
| `recordVideoProgress` | Records playback progress and detects invalid seeking |
| `earnFromVideo` | Uses a transaction to award $0.20 once |
| `requestWithdrawal` | Creates a withdrawal and reserves wallet funds |
| `reviewWithdrawal` | Allows admin to approve or reject a withdrawal |
| `markWithdrawalPaid` | Marks an approved withdrawal as paid |
| `startVideoPayment` | Starts a Paynow campaign package payment |
| `checkVideoPayment` | Checks and records the campaign payment result |

## 13. Campaign Creation and Approval

```mermaid
flowchart TD
    A[Company signs in] --> B[Select campaign package]
    B --> C[Upload video and create quiz]
    C --> D[Start Paynow payment]
    D --> E{Payment successful?}
    E -- No --> F[Keep campaign pending_payment]
    E -- Yes --> G[Set campaign pending]
    G --> H[Admin reviews campaign]
    H --> I{Approved?}
    I -- No --> J[Set campaign rejected]
    I -- Yes --> K[Set campaign approved]
    K --> L[Eligible users see campaign]
```

### Campaign packages

| Views | Package price |
|---:|---:|
| 100 | $50 |
| 500 | $300 |
| 1,000 | $500 |
| 1,500 | $800 |

### Campaign statuses

| Status | Meaning |
|---|---|
| `pending_payment` | Company has created the campaign but has not completed payment |
| `pending` | Payment is complete or test submission is complete, awaiting admin review |
| `approved` | Campaign is live for its target audience |
| `rejected` | Campaign was rejected by the admin |

## 14. Reward Workflow

The standard reward is **$0.20 per completed eligible video**.

```mermaid
sequenceDiagram
    participant User
    participant Web as Next.js
    participant Function as Cloud Function
    participant DB as Firestore

    User->>Web: Open an approved video
    Web->>Function: startVideoWatch
    Function->>DB: Validate role, audience and view limit
    Function->>DB: Create watch session
    loop During playback
        Web->>Function: recordVideoProgress
        Function->>DB: Update watched progress
    end
    User->>Web: Finish video
    Web->>Function: earnFromVideo
    Function->>DB: Transaction checks earning, session and audience
    Function->>DB: Create earnings document
    Function->>DB: Update user balance
    Function->>DB: Increment campaign views
```

### Reward rules

- User must be signed in.
- Account must be active.
- Account role must match the campaign audience.
- Campaign must be approved.
- Campaign must not be a test campaign.
- A reward document must not already exist.
- The full viewing session must be marked complete.
- The campaign paid view limit must not be reached.
- The balance update and view count are performed in a Firestore transaction.

## 15. Withdrawal Workflow

The minimum withdrawal amount is **$5.00**.

```mermaid
stateDiagram-v2
    [*] --> pending: User requests withdrawal
    pending --> approved: Admin approves
    pending --> pending: Admin rejection refunds balance
    approved --> paid: EcoCash transfer completed manually
    paid --> [*]
```

When a withdrawal is requested:

1. The amount is validated.
2. The wallet balance is checked.
3. The wallet amount is reserved by deducting it.
4. A withdrawal document is created with `pending` status.

When rejected:

1. The request status may be updated.
2. The reserved amount is returned to the user's balance.

When approved:

1. The status is changed to `approved`.
2. The actual EcoCash transfer is performed manually.
3. An admin marks the withdrawal as `paid`.

## 16. Payment Integration

Paynow integration credentials:

- `PAYNOW_INTEGRATION_ID`
- `PAYNOW_INTEGRATION_KEY`

These values must be stored in Firebase Secret Manager and must never be placed in `.env.local` or browser code.

The package payment functions start a hosted Paynow transaction and then verify the payment result before changing the campaign payment state.

## 17. Environment Configuration

Create `.env.local` from `.env.local.example`.

```text
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

Firebase client configuration is a project identifier and may be public. The actual access controls are enforced through Firebase Authentication and security rules.

Cloud Function secrets must use Firebase Secret Manager.

## 18. Deployment Configuration

`firebase.json` defines the following Firebase resources:

- Firestore database rules
- Firestore indexes
- Firebase Storage rules
- Firebase Cloud Functions

### Root package scripts

| Script | Command |
|---|---|
| Development | `npm run dev` |
| Production build | `npm run build` |
| Production server | `npm run start` |
| Next.js lint | `npm run lint` |
| Build functions | `npm run functions:build` |

### Firebase function scripts

| Script | Command |
|---|---|
| Build functions | `npm --prefix functions run build` |
| Deploy functions | `npm --prefix functions run deploy` |

## 19. Local Development

### Prerequisites

- Node.js 20 or newer
- npm
- Firebase project
- Firebase CLI for deployment
- Paynow merchant account for live payments

### Start the web application

```powershell
npm install
Copy-Item .env.local.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### Enable required Firebase services

1. Enable Email/Password authentication.
2. Configure authorized domains.
3. Create the Firestore database.
4. Initialize Firebase Storage.
5. Deploy Firestore rules and indexes.
6. Deploy Storage rules.
7. Configure and deploy Cloud Functions.

### Deploy resources

```powershell
firebase deploy --only firestore:rules,firestore:indexes
firebase deploy --only storage
npm run functions:build
firebase deploy --only functions
```

## 20. Testing and Operations

### Test campaign mode

The application includes an administrator test mode for saving campaigns without requiring payment.

Test campaigns:

- Use test payment status.
- Do not issue student rewards.
- Must remain clearly identified as test campaigns.
- Are subject to strict Firestore test-campaign rules.

### Browser and reward integrity

The server validates:

- Video duration
- Playback progress
- Session completion
- User role
- Campaign audience
- Campaign status
- Paid view limits
- Once-only earnings

No ordinary web video player can completely prevent screen recording or a modified client. The server-side session and transaction checks provide additional protection against normal replay and duplicate reward attempts.

## 21. Known Operational Limits

- The Next.js web app does not currently have a Firebase Hosting target configured.
- Event and student shop sample data may not represent live, verified listings.
- EcoCash transfers are manually processed.
- Reward integrity depends on valid video duration and server playback checks.
- Local `public/uploads` storage depends on persistent disk availability and is less suitable than managed object storage for scaled or serverless hosting.
- The project has no dedicated automated test suite documented in the current package scripts.

## 22. Pre-Launch Checklist

- Replace sample events with verified events.
- Replace sample marketplace listings with verified sellers.
- Configure the production Firebase project.
- Enable Firebase Authentication.
- Deploy Firestore rules and indexes.
- Deploy Storage rules.
- Configure Firebase Storage buckets.
- Configure Paynow integration secrets.
- Configure Paynow production credentials.
- Create and verify the administrator account.
- Test account registration and role assignment.
- Test student email verification.
- Test campaign upload, payment, approval and playback.
- Test reward eligibility and once-only earning.
- Test withdrawals, rejection refunds and EcoCash marking.
- Test the application on mobile screen sizes.
- Deploy the Next.js application to a production host with persistent or managed storage.
