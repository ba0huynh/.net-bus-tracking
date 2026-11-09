# Setting and changing a password

Three new endpoints, all requiring a signed-in session.

| | |
|---|---|
| `GET /auth/password` | does this account have a password? |
| `POST /auth/password/code` | email a code to someone who does not |
| `PUT /auth/password` | set or change it |

---

## 1. Why there are two flows

A user who signed up with **email and password** proves it is really them by typing their
current password.

A user who signed up with **Google or Apple has no password to type.** Being signed in is
not proof on its own — someone holding an unlocked phone is signed in too — so they get a
6-digit code by email and type that instead.

Setting a password that way also **links password sign-in to their existing account**.
They keep signing in with Google or Apple exactly as before, and gain email + password as
a second way in. It is the same account either way, not a new one.

**Ask first, then branch.** Do not show a "current password" field before you know there
is one.

```
GET /auth/password
      │
  hasPassword ?
      │
  true ──────────► [Current password] [New password]  ──► PUT /auth/password
      │                                                    { currentPassword, newPassword }
      │
  false ─────────► POST /auth/password/code
                   "We sent a code to {email}"
                   [Code] [New password]              ──► PUT /auth/password
                                                          { code, newPassword }
```

---

## 2. GET /auth/password

```jsonc
GET /auth/password
→ 200
{
  "hasPassword": false,
  "email": "someone@gmail.com",
  "providers": ["google"],
  "codeLength": 6
}
```

| Field | Meaning |
|---|---|
| `hasPassword` | `true` → use the current-password flow. `false` → use the code flow. |
| `email` | Where a code would go. **Show it** — for a Google user this is their Google address, and they may not expect it. |
| `providers` | How they can sign in today: `credential`, `google`, `apple`. Useful for "You signed in with Google". |
| `codeLength` | Digits in the code, for sizing the input. Read it rather than hardcoding 6. |

`email` can in principle be `null` for an account with no address at all. Treat that as
"cannot set a password" and hide the option rather than sending an empty code request.

Call it every time the screen opens, not once at login — the answer changes the moment a
password is set.

---

## 3. POST /auth/password/code

No body.

```jsonc
POST /auth/password/code
→ 200 { "email": "someone@gmail.com", "expiresInMinutes": 10 }
→ 409 { "error": "password-already-set", "message": "…" }
```

Sends a 6-digit code to the account's email. Valid for **10 minutes** — use
`expiresInMinutes` for the countdown rather than hardcoding it.

**Each request replaces the previous code.** A code from an older email stops working the
moment a new one is sent, so a user who taps "resend" and then types the code from the
first email will be rejected. Word the resend action clearly and, ideally, disable it for
30–60 seconds after sending.

`409 password-already-set` means they *do* have a password and should be on the other
flow — refetch `GET /auth/password` and switch, rather than showing the error.

---

## 4. PUT /auth/password

Exactly one of `currentPassword` or `code`, never both, never neither.

```jsonc
// has a password
PUT /auth/password
{ "currentPassword": "oldpass123", "newPassword": "newpass456" }

// does not — code from the email
PUT /auth/password
{ "code": "482915", "newPassword": "newpass456" }

→ 200 { "hasPassword": true, "email": "someone@gmail.com" }
```

- `newPassword` — **minimum 8 characters.** Enforce it client-side; the server returns the
  Zod shape (see §6), not a friendly message, if you do not.
- Sending both, or neither, is a 400 validation error. It is not one of the coded errors —
  it means the client picked the wrong branch.

**After a success, `hasPassword` is `true` forever.** The account now has a credential
login. Refresh any cached `GET /auth/password` result.

The session is **not** invalidated and no re-login is needed — the user stays signed in,
on this device and on any other.

---

## 5. Errors

Same envelope as the rest of auth: `{ error, message }`, where `error` is the stable code
and `message` is already in the user's language. See
[auth-errors.md](./auth-errors.md).

| Code | Status | From | Meaning and handling |
|---|---|---|---|
| `invalid-current-password` | 401 | `PUT` | Wrong current password. Show under that field; do not clear `newPassword`. |
| `invalid-code` | 400 | `PUT` | Wrong, expired, already used, or superseded by a resend. Let them retype; offer resend. |
| `too-many-attempts` | 429 | `PUT` | Five wrong codes. The code is **discarded** — they must request a new one. Send them back to the resend step; retyping cannot work. |
| `password-already-set` | 409 | `POST`, `PUT` | They have a password. Refetch `GET /auth/password` and switch flow. |
| `password-not-set` | 409 | `PUT` | Sent `currentPassword` but there is none. Same fix, other direction. |
| `no-email` | 400 | `POST`, `PUT` | No address to send to. Hide the feature. |
| — | 401 | all three | No or expired session. Normal auth refresh. |

The two 409s both mean **your `hasPassword` is stale**. They are recoverable without
bothering the user: refetch and re-render the correct form.

---

## 6. Validation errors look different

A body that fails the schema never reaches the handler and comes back in the validator's
own shape, not `{ error, message }`:

```jsonc
→ 400 { "success": false, "error": { "name": "ZodError", "message": "[ … ]" } }
```

You get this for a `newPassword` under 8 characters, and for sending both or neither
proof. Branch on `typeof body.error === "string"` to tell the two 400 shapes apart.

---

## 7. Implementation notes

**Security wording.** The code is the only thing standing between a borrowed unlocked
phone and a permanent password on the account, so treat it like a login step: no
autofill of the field from anywhere but the OS SMS/email autofill, and do not log it.

**Countdown and resend.** Start a 10-minute timer from the `POST` response and show the
remaining time. Disable resend briefly after each send, and make it obvious that
resending invalidates the earlier code.

**The email arrives in Vietnamese.** The code email is not currently localised — it is
Vietnamese regardless of the `x-locale` header, even though the API's `message` fields do
follow it. Ask backend if you need it to match.

**Do not build "remove password".** There is no endpoint for it, deliberately — it would
let a user lock themselves out of the only login they can still use.

**A change does not sign other devices out.** If you want that behaviour, say so; it is a
backend change, not something the app can do on its own.
