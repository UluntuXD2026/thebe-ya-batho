# Thebe Ya Batho

A mobile personal-safety app for South Africa. Users sign up with a phone number, build a private network of emergency contacts, and can trigger a one-tap SOS alert that shares their live GPS location with those contacts in real time.

- **Frontend**: Expo / React Native app (`frontend/`)
- **Backend**: Node.js + Express + MongoDB API with Socket.IO for real-time delivery (`backend/`)

## Core features

- **Phone + OTP authentication** — sign up and sign in with a South African phone number and a one-time SMS code (no email/password). See [backend/README.md](backend/README.md#auth) for the endpoint flow.
- **Emergency contacts** — match phone contacts against registered users, send/accept/reject "be my emergency contact" requests, and manage the resulting contact list.
- **Emergency (SOS) alerts** — trigger an alert with a type (sickness, crime, accident, violence, other) and the user's current GPS location; all accepted emergency contacts are notified instantly over Socket.IO and Expo push notifications.
- **Notifications** — an in-app notification list, backed by real-time Socket.IO events and Expo push notifications for when the app is backgrounded.
- **Past emergencies** — history of alerts a user has triggered, with resolve/delete controls.

Real-time chat/messaging was built once and then fully reverted at the user's request — the "Community" screen only lists emergency contacts (styled like an inbox), it is not a chat feature.

## Architecture notes

- The mobile app does **not** use `expo-router` file-based routing for its main flow. [frontend/src/app/index.tsx](frontend/src/app/index.tsx) is a single component that manually switches between screen components (`LandingPage`, `SignInPage`, `HomePage`, ...) based on local state. `expo-router` is only wired up for the `index`/`explore` tab shell.
- The backend keeps a single Socket.IO server ([backend/socket.js](backend/socket.js)). Each authenticated client joins a room named after its own user ID (`socket.emit("register", userId)`), and [backend/services/notificationService.js](backend/services/notificationService.js) emits `newNotification` events into that room whenever a `Notifications` document is created (emergency alerts, contact requests).
- Auth uses short-lived JWT access tokens (30 days) plus a refresh token (90 days) stored on the `User` document, both signed with separate secrets (`JWTKEY`, `REFRESH_SECRET`).
- OTP codes are sent via SMS Portal (`https://rest.smsportal.com`), see `getSmsPortalToken`/`sendSMS` in [backend/routes/auth.js](backend/routes/auth.js) and [backend/routes/contacts.js](backend/routes/contacts.js).

## Project structure

```
thebe-ya-batho
├─ backend
│  ├─ middleware/auth.js        # JWT verification middleware
│  ├─ models/                   # Mongoose schemas (User, ContactRequest, EmergencyAlert, Notifications)
│  ├─ routes/                   # auth, contacts, emergency, notifications
│  ├─ services/notificationService.js
│  ├─ socket.js                 # Socket.IO room management
│  ├─ utils/phone.js            # SA phone number normalization
│  └─ server.js                 # Express app entrypoint
└─ frontend
   ├─ src/app/                  # expo-router shell (tabs), index.tsx drives the real screen flow
   ├─ src/screens/
   │  ├─ signin/ signup/        # Landing, sign in/up, OTP verification, profile setup
   │  ├─ homepage/               # HomePage (main screen), ProfileScreen
   │  ├─ community/              # Contacts list ("Community"), manage/add contacts
   │  ├─ emergency/               # SOS trigger, help screens, past emergencies
   │  └─ responder/               # Emergency request screen (in progress)
   ├─ src/lib/                  # api.ts (backend client), auth.ts (token storage), config.ts (API base URL)
   └─ src/components/, constants/, hooks/
```

## Getting started

### Prerequisites

- Node.js and npm
- A MongoDB database (local or Atlas) — connection string for `MONGO_URI`
- An SMS Portal account (for sending OTP codes) — `SMSPORTAL_CLIENT_ID` / `SMSPORTAL_API_SECRET`
- Expo CLI (`npx expo`) and either Expo Go, an Android emulator, or an iOS simulator

### Backend

```bash
cd backend
npm install
```

Create `backend/.env` with:

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | yes | Port the Express/Socket.IO server listens on |
| `MONGO_URI` | yes | MongoDB connection string |
| `JWTKEY` | yes | Secret used to sign access tokens |
| `REFRESH_SECRET` | yes | Secret used to sign refresh tokens |
| `SMSPORTAL_CLIENT_ID` | yes | SMS Portal API client ID, used to send OTP codes |
| `SMSPORTAL_API_SECRET` | yes | SMS Portal API secret |

Then run:

```bash
npm start   # nodemon server.js
```

### Frontend

```bash
cd frontend
npm install
npx expo start
```

The backend base URL is hardcoded in [frontend/src/lib/config.ts](frontend/src/lib/config.ts) to the deployed Railway backend — the `EXPO_PUBLIC_API_URL` env var described in that file's comment is **not** actually read by the code. To point the app at a local backend during development, edit `API_BASE_URL` in that file directly.

## API reference

See [backend/README.md](backend/README.md) for the full REST API and Socket.IO event reference.

## Known limitations

- **Frontend calls backend routes that don't exist yet**: `POST /contacts/push-token`, `POST /contacts/set-contact-name/:id`, `POST /notifications/mark-read-by-emergency/:id`, and `POST /notifications/mark-read-by-request/:id` are called from [frontend/src/lib/api.ts](frontend/src/lib/api.ts) and [frontend/src/screens/homepage/HomePage.tsx](frontend/src/screens/homepage/HomePage.tsx), but no matching routes exist in `backend/routes/contacts.js` or `backend/routes/notifications.js` — these calls currently 404.
- **Re-registration bug**: `POST /auth/register` rejects with "User already exists" if *any* row exists for that number, even an unverified one left over from an abandoned signup.
- **`BiometricSignInPage` is intentionally disconnected** from the real sign-in flow — its "Use OTP Instead" button is a no-op. This was a deliberate choice, not an oversight.
- **No automated tests** in either `backend/package.json` or `frontend/package.json`.
- Phone + OTP is the intended permanent auth model for this app, not a placeholder for email/password.
