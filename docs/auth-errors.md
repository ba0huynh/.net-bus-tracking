# Auth errors — what changed

Every auth failure now returns a **stable code** plus a **human message in the caller's
language**, at a **proper HTTP status**. Previously they came back as HTTP `200` with an
English prose string.

```jsonc
// before — HTTP 200
{ "error": "Invalid credentials" }

// now — HTTP 401
{ "error": "invalid-credentials", "message": "Email hoặc mật khẩu không đúng" }
```

- **`error`** — branch on this. Stable, lowercase, kebab-case; safe to `switch` on.
- **`message`** — show this. Already translated; do not map codes to your own strings.

---

## 1. Two breaking changes

**Failures are no longer HTTP 200.** If your HTTP layer only parses the body on `2xx`, a
wrong password will now surface as a generic network error instead of a sign-in message.
This is the change most likely to break you — check it first.

**The codes are renamed.** They were prose; they are now identifiers.

| Endpoint | Old body (status 200) | New code | New status |
|---|---|---|---|
| `POST /auth/signin` | `"No account"` | `no-account` | **401** |
| `POST /auth/signin` | `"Invalid credentials"` | `invalid-credentials` | **401** |
| `POST /auth/signin` | `"Account not verified"` | `not-verified` | **403** |
| `POST /auth/signin` | *(crashed with 500)* | `account-banned` | **403** |
| `POST /auth/signup` | `"Account exist"` | `account-exists` | **409** |
| `PUT /auth/email-verification` | `"Invalid token"` | `invalid-token` | **400** |
| `PUT /auth/password-recovery` | `"token invalid"` | `invalid-token` | **400** |

Note the last two: the same condition previously returned `"Invalid token"` on one
endpoint and `"token invalid"` on the other. Anything matching those two strings was
already matching one of them wrongly. They are one code now.

**Success responses are unchanged.** `POST /signin` still returns `{ "data": … }`,
`POST /signup` and `PUT /email-verification` still return `{}`, and `POST
/email-verification`, `POST /password-recovery` and `POST /signout` still return the plain
text `"done"`.

---

## 2. The codes

| Code | Status | Means | Suggested handling |
|---|---|---|---|
| `no-account` | 401 | No credential account for that email | Offer sign-up, or point at Google/Apple if they may have used those |
| `invalid-credentials` | 401 | Wrong password | Show under the password field; offer password recovery |
| `not-verified` | 403 | Account exists, email never confirmed | Show a "resend verification" action → `POST /auth/email-verification` |
| `account-banned` | 403 | The email is suspended | Show the message and stop; no retry, no recovery flow |
| `account-exists` | 409 | Email already registered | Send them to sign-in with the email prefilled |
| `invalid-token` | 400 | Verification / recovery link expired or wrong | Offer to send a fresh link |

**Do not distinguish `no-account` from `invalid-credentials` in the UI** if you care about
account enumeration — the API separates them because the app needs to offer different next
steps, but showing "this email is not registered" tells anyone who asks which emails
exist. Use the generic message on the sign-in form if that matters to you; both carry a
sensible one.

---

## 3. Localisation

`message` follows the request's locale, resolved from the same headers as everywhere else:

```
x-locale: en          // or x-language
accept-language: en-GB,en;q=0.9    // fallback, q-values honoured, en-GB → en
```

Vietnamese when neither is present or the language is not supported. Send the header you
already send for the rest of the API and nothing else is needed.

```jsonc
// x-locale: en
{ "error": "no-account", "message": "No account found for this email" }
// no header → vi
{ "error": "no-account", "message": "Không tìm thấy tài khoản với email này" }
```

---

## 4. Validation errors are a different shape

A body that fails schema validation — a malformed email, a missing field — never reaches
the handler, so it does **not** get this envelope. It returns `400` in the validator's own
format:

```jsonc
// POST /auth/signin { "email": "not-an-email", "password": "x" }
→ 400
{ "success": false, "error": { "name": "ZodError", "message": "[ … ]" } }
```

So a `400` from these endpoints is one of two things. Branch on the presence of `error`
as a **string**:

```ts
type AuthFailure = { error: string; message: string }

const isAuthFailure = (body: unknown): body is AuthFailure =>
  typeof body === "object" && body !== null &&
  typeof (body as any).error === "string"
```

Validate client-side before submitting and the Zod shape should not reach your users.

---

## 5. Migration checklist

1. **Stop treating non-2xx as a transport failure** on the auth endpoints — parse the JSON
   body on 400/401/403/409 too. Without this, everything below is unreachable.
2. Replace prose matching (`error === "Invalid credentials"`) with the new codes.
3. Collapse `"Invalid token"` / `"token invalid"` handling into `invalid-token`.
4. Add `account-banned` — new, and previously a 500.
5. Render `message` directly instead of your own copy, so the text follows the user's
   language and any wording change lands without an app release.
6. Keep a fallback for an unrecognised `error` value: show `message` if present, otherwise
   your generic error string. New codes may be added.

```ts
switch (body.error) {
  case "no-account":
  case "invalid-credentials":  return showFieldError(body.message)
  case "not-verified":         return showResendVerification(body.message)
  case "account-banned":       return showBlocked(body.message)
  case "account-exists":       return goToSignIn({ email, notice: body.message })
  case "invalid-token":        return offerNewLink(body.message)
  default:                     return showGeneric(body.message ?? t("somethingWentWrong"))
}
```

---

## 6. Not covered by this change

The social routes (`/auth/social/google`, `/auth/social/apple`, and the OAuth callbacks)
still throw on failure and surface as `500`. A bad or expired `idToken` / `identityToken`
gives no code and no message. Treat any non-2xx from those as a generic "sign-in failed"
and retry from the provider — and ask backend if you need to tell the failure modes apart.
