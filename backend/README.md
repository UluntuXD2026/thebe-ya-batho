# Backend API reference

Express + MongoDB (Mongoose) + Socket.IO API for Thebe Ya Batho. Base URL in production: `https://thebe-ya-batho-backend-production.up.railway.app`.

All request/response bodies are JSON. Endpoints marked **Auth** require an `Authorization: Bearer <accessToken>` header, verified by [middleware/auth.js](middleware/auth.js), which sets `req.user = { userid }`.

Phone numbers are accepted in any common SA format and normalized server-side to `+27XXXXXXXXX` by [utils/phone.js](utils/phone.js) before being matched or stored.

## Auth — `/auth`

| Method & path | Auth | Body | Notes |
|---|---|---|---|
| `POST /auth/register` | – | `{ number }` | Creates an unverified `User`, generates a 6-digit code (10 min expiry), sends it via SMS Portal. Rejects if a user already exists for that number (see [known limitations](../README.md#known-limitations) — this includes unverified rows). |
| `POST /auth/verify` | – | `{ number, code }` | Confirms the OTP, marks the user verified, returns `{ token, refreshToken, firstName }`. `token` expires in 30 days, `refreshToken` in 90 days. |
| `POST /auth/login` | – | `{ number }` | For an existing user, generates and SMS's a fresh OTP code. |
| `POST /auth/logout` | Yes | – | Clears the stored refresh token for the caller. |
| `POST /auth/refresh` | – | `{ refreshToken }` | Verifies the refresh token against the stored value and issues a new 30-day access token. |
| `POST /auth/complete-profile` | Yes | `{ firstName, lastName }` | Sets the user's name after signup. |

## Contacts — `/contacts`

| Method & path | Auth | Body / params | Notes |
|---|---|---|---|
| `POST /contacts/matches` | Yes | `{ numbers: string[] }` | Given a device contact list, returns which numbers belong to verified app users. |
| `POST /contacts/request` | Yes | `{ number }` | Sends an emergency-contact request. If the number isn't a registered user, sends an SMS invite instead of creating a `ContactRequest`. |
| `GET /contacts/see-requests-received` | Yes | – | Pending requests sent *to* the caller. |
| `GET /contacts/see-requests-sent` | Yes | – | All requests the caller has sent, any status. |
| `POST /contacts/request/:id/accept` | Yes | – | Accepts a pending request addressed to the caller. |
| `POST /contacts/request/:id/reject` | Yes | – | Rejects a pending request addressed to the caller. |
| `GET /contacts/emergency-contacts` | Yes | – | Accepted requests the caller sent — i.e. the caller's emergency contacts. |
| `GET /contacts/emergency-contact-for` | Yes | – | Accepted requests addressed to the caller — i.e. who the caller is an emergency contact for. |
| `DELETE /contacts/emergency-contact-remove/:id` | Yes | – | Deletes a `ContactRequest` the caller created. |
| `GET /contacts/get-name/:id` | Yes | – | Returns `{ name }` for a given user ID. |

> Not implemented: the frontend also calls `POST /contacts/push-token` and `POST /contacts/set-contact-name/:id`, neither of which exist in [routes/contacts.js](routes/contacts.js).

## Emergency — `/emergency`

| Method & path | Auth | Body / params | Notes |
|---|---|---|---|
| `POST /emergency/` | Yes | `{ type, location }` | `type` is one of `police`, `ambulance`, `fire`, `other`; `location` is `{ lat, lng }`. Creates an `EmergencyAlert` and sends a notification (in-app + Socket.IO) to every accepted emergency contact. |
| `GET /emergency/getEmergency` | Yes | – | Caller's alerts, sorted active-first then newest. |
| `GET /emergency/getEmergencyFromId/:id` | Yes | – | A single alert by ID. |
| `DELETE /emergency/deleteEmergency/:id` | Yes | – | Deletes an alert. |
| `POST /emergency/resolve/:id` | Yes | – | Marks the caller's own alert `resolved`. |

## Notifications — `/notifications`

| Method & path | Auth | Body / params | Notes |
|---|---|---|---|
| `GET /notifications/` | Yes | – | Caller's notifications, newest first. |
| `POST /notifications/mark-read/:id` | Yes | – | Marks a single notification read. |

> Not implemented: the frontend also calls `POST /notifications/mark-read-by-emergency/:id` and `POST /notifications/mark-read-by-request/:id`, neither of which exist in [routes/notifications.js](routes/notifications.js).

## Real-time (Socket.IO)

Server setup in [socket.js](socket.js). No auth handshake — a client joins its own notification room after connecting:

```js
const socket = io(API_BASE_URL);
socket.emit("register", userId); // joins a room named after the user's ID
socket.on("newNotification", (notification) => { ... });
```

[services/notificationService.js](services/notificationService.js) is the single place that creates a `Notifications` document and emits `newNotification` to `io.to(userId)` — currently called only from the emergency-alert route.

## Data models

- **User** ([models/User.js](models/User.js)) — `firstName`, `lastName`, `number` (unique), `isVerified`, `verificationCode`, `verificationCodeExpires`, `refreshToken`.
- **ContactRequest** ([models/ContactRequest.js](models/ContactRequest.js)) — `from`, `to` (User refs), `status` (`pending`/`accepted`/`rejected`), `createdAt`.
- **EmergencyAlert** ([models/EmergencyAlert.js](models/EmergencyAlert.js)) — `user` (ref), `type` (`police`/`ambulance`/`fire`/`other`), `location: { lat, lng }`, `status` (`active`/`resolved`), timestamps.
- **Notifications** ([models/Notifications.js](models/Notifications.js)) — `user` (ref), `type` (`emergency`/`system`/`contact-request`), `title`, `body`, `data`, `read`, timestamps.

## Misc

- `GET /` — returns all users (debug endpoint, no auth).
- `DELETE /delete` — deletes all users (debug/test endpoint, no auth). **Destructive and unauthenticated** — do not expose this in a production deployment without locking it down.
