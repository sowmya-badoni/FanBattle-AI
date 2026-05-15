# FanBattle AI

FanBattle AI is a working full-stack MVP for realtime sports fan engagement. Users sign in, predict match winners/scores/MVPs, earn XP, build streaks, unlock badges, climb a live leaderboard, and receive AI-personalized challenges during a simulated tournament season.

## Stack

- Next.js 15 App Router
- TypeScript
- TailwindCSS
- Firebase Auth and Firestore
- Gemini API via `app/api/challenge`
- Framer Motion
- Shadcn-style UI primitives in `components/ui`

## What Works

- Google auth when Firebase env vars are configured
- Persistent demo auth fallback when Firebase is not configured
- Firestore-backed users, matches, predictions, and leaderboard
- LocalStorage realtime fallback for demo and offline development
- Match simulator with kickoff, score updates, MVPs, event feed, and completion
- Prediction locking once matches start
- Automatic XP, level, streak, rank tier, and badge awards after completion
- Dynamic badges: Streak Master, Perfect Predictor, Comeback King, Tournament Grinder
- Gemini-generated daily challenge with a deterministic fallback
- `Simulate Tournament` button that seeds fixtures, auto-submits demo predictions, runs live scores, resolves matches, and updates rewards

## Firebase Setup

1. Create a Firebase project at <https://console.firebase.google.com>.
2. Add a Web app.
3. Enable Authentication, then enable Google as a sign-in provider.
4. Create a Firestore database.
5. Add these development security rules while testing:

```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

6. Copy `.env.example` to `.env.local` and fill in:

```bash
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

Without these values, the app intentionally runs in demo mode using local persistence.

## Gemini Setup

1. Create an API key in Google AI Studio.
2. Add it to `.env.local`:

```bash
GEMINI_API_KEY=
```

If no key is present, the challenge endpoint returns adaptive fallback quests based on user stats.

## Run Locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

## Demo Flow

1. Start a demo session or sign in with Google.
2. Click `Simulate Tournament`.
3. Watch matches move from scheduled to live to completed.
4. Predictions lock at kickoff.
5. Completed matches automatically award XP, streaks, badges, and leaderboard movement.

## Deploy

### Vercel

1. Push this repository to GitHub.
2. Import it in Vercel.
3. Add the Firebase and Gemini environment variables.
4. Deploy.

### Firebase Hosting

Next.js SSR works best through Firebase App Hosting or Cloud Run. For Firebase App Hosting:

1. Connect the repo in Firebase App Hosting.
2. Add environment variables.
3. Deploy from the Firebase console workflow.

## Project Structure

- `app/page.tsx` - main product experience and realtime orchestration
- `app/api/challenge/route.ts` - Gemini AI challenge endpoint
- `lib/game-engine.ts` - match simulation, XP, levels, standings, badges
- `lib/firebase.ts` - Firebase adapters and local demo fallback
- `lib/demo-data.ts` - teams, fixtures, players, seeded leaderboard users
- `components/ui/*` - reusable shadcn-style UI primitives
