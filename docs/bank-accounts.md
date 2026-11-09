# Bank accounts — mobile integration

**Server:** [`bank_account.route.ts`](../src/modules/bank_account/bank_account.route.ts) ·
[`bank_account.service.ts`](../src/modules/bank_account/bank_account.service.ts)

A user can save several bank accounts and mark one as the **default** — the account
employers see and pay into. Everything here requires a session; the whole route group is
behind auth.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/bank-accounts` | All of the user's accounts |
| `GET` | `/bank-accounts/default` | The one payouts go to |
| `POST` | `/bank-accounts` | Add an account |
| `PATCH` | `/bank-accounts/:bankAccountId` | Edit one |
| `DELETE` | `/bank-accounts/:bankAccountId` | Remove one |

---

## 1. The default account

```http
GET /bank-accounts/default
Authorization: <session>
```

```jsonc
{
  "id": "98d70264-…",
  "number": "056205012942",
  "bin": "970418",
  "code": "BIDV",
  "shortName": "BIDV",
  "name": "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam",
  "logo": "https://cdn.vietqr.io/img/BIDV.png"
}
```

**Returns `null` with a `200` when no default is set.** That is an ordinary state — a
new user has no accounts at all — so render an empty/"add an account" state rather than
treating it as an error. It is not a `404`.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | The **bank account** id — pass it to `PATCH`/`DELETE`, or to set the default. |
| `number` | `string` | The account number. Sensitive: do not log or cache it. |
| `bin` | `string` | The bank's BIN — the id the bank itself is keyed by. |
| `code` | `string` | Short bank code, e.g. `"BIDV"`. |
| `shortName` | `string` | Short display name. |
| `name` | `string` | Full legal bank name — long; expect it to wrap. |
| `logo` | `string` | Full URL, ready to render. |

The shape is **identical to one element of `GET /bank-accounts`**, so the same row
component renders both lists and the default.

`null` also comes back if the stored default points at an account that has been deleted,
or at one belonging to another user — the server checks ownership on the way out rather
than trusting the stored id. See §4.

---

## 2. Listing all accounts

```http
GET /bank-accounts
```

Returns an array of the same objects, `[]` when there are none. There is no `isDefault`
flag on the rows — match them against `GET /bank-accounts/default` by `id`:

```ts
const [accounts, def] = await Promise.all([
  api.get("/bank-accounts"),
  api.get("/bank-accounts/default"),
]);
const rows = accounts.map(a => ({ ...a, isDefault: a.id === def?.id }));
```

---

## 3. Adding, editing, removing

```http
POST /bank-accounts        { "number": "056205012942", "bankBin": "970418" }
PATCH /bank-accounts/:id   { "number": "…", "bankBin": "…" }
DELETE /bank-accounts/:id
```

- `bankBin` is the `bin` from the bank list, **not** `code` and not the bank's name.
- `POST` returns the new account's **id as a bare string**, not an object.
- `PATCH` returns the text `"id"` — a placeholder, not the id. Ignore the body; treat a
  `200` as success and refetch.
- `DELETE` returns `{ "message": "Bank account deleted" }`.
- `PATCH` and `DELETE` are scoped to the owner, so someone else's id simply changes
  nothing — you get a `200` either way. Do not read success as "the account existed".

Neither `POST` nor `PATCH` validates the body, so a missing `number` or `bankBin`
reaches the database and fails as a `500`. Check both before sending.

---

## 4. Setting the default

There is no dedicated endpoint. The default lives on the **user**:

```http
PATCH /users     { "defaultBankAccountId": "98d70264-…" }
```

Two things to be careful about:

1. **It is not validated.** The server accepts any string, including an id belonging to
   another user or one that does not exist. Only ever send an `id` you got from
   `GET /bank-accounts` for the signed-in user.
2. **Deleting the default does not clear it.** `DELETE /bank-accounts/:id` removes the
   account but leaves `defaultBankAccountId` pointing at it. `GET /bank-accounts/default`
   then returns `null` — correct, but the stale value stays on the user record. After
   deleting the account that was the default, send
   `PATCH /users { "defaultBankAccountId": null }` to tidy up.

---

## 5. Where the default shows up elsewhere

Employers see this account, not the whole list, when they look at a worker:

- `GET /jobs/:jobId/workers/:id/profile` → `bankAccount`
- `GET /jobs/:jobId/workers/:id` → `detail.bankAccount`

So the default is what actually gets paid. Worth making that obvious in the UI —
"payouts go here" rather than a neutral "default" label.

---

## 6. Paying a worker — VietQR

Not our API, but it is what the default account is *for*. Both of these are public and
need no key.

### 6.1 The transfer QR image

```
https://img.vietqr.io/image/{bin}-{accountNumber}-compact.png
```

`bin` and `accountNumber` are the `bin` and `number` from the account. `compact` is the
QR with the bank's logo; `qr_only`, `compact2` and `print` are the other templates.

Optional query params pre-fill the transfer: `?amount=300000&addInfo=Luong%20ca%20T2`.
We do not send them — a job's payable amount is not on the worker profile — so the QR is
open-amount and the payer types the figure in.

Two rendering notes: the image must sit on a **white** background in dark mode or
scanners fail on it, and the URL is a plain image so it needs no auth header.

### 6.2 Opening the payer's own banking app

VietQR publishes a directory of bank apps and their deeplinks, keyed by BIN:

```http
GET https://api.vietqr.io/v2/android-app-deeplinks
GET https://api.vietqr.io/v2/ios-app-deeplinks
```

```jsonc
{
  "code": "00",
  "desc": "…",
  "data": {
    "apps": [
      {
        "appId": "970418",                  // the bank's BIN — matches our `bin`
        "appName": "BIDV SmartBanking",
        "appLogo": "https://…/BIDV.png",
        "bankName": "BIDV",
        "deeplink": "https://dl.vietqr.io/pay/app/bidv"
      }
    ]
  }
}
```

`appId` is the BIN, so no mapping table is needed — match it against the account's `bin`
and `Linking.openURL(deeplink)`.

**This is the *payer's* bank, not the payee's.** To pay a worker you open *your own*
banking app and scan *their* QR, so the BIN to look up comes from the signed-in user's
`GET /bank-accounts/default` — not from the worker's account on their profile.

Which means the flow needs a branch for "the payer has no default account set": there is
nothing to open, and the fix is on `/bank-accounts`. Prompt rather than fail silently.

Not every bank in the account list appears in the directory. Treat a missing entry as
"no app link" and fall back to the QR image, which always works.

---

## 7. Things that will bite you

- **`GET /default` returns `null`, not `404`,** when nothing is set.
- **`POST` returns a bare string id**, not JSON.
- **`PATCH` returns the literal text `"id"`** — meaningless, ignore it.
- **No `isDefault` on list rows** — compare ids yourself.
- **`bankBin` ≠ `code`.** `"970418"`, not `"BIDV"`.
- **Deleting the default leaves a dangling `defaultBankAccountId`** — clear it yourself.
- **Account numbers are sensitive.** Do not put them in logs, analytics, or crash
  reports, and do not cache them to disk.
- **The VietQR deeplink directory is keyed by the *payer's* bank**, not the payee's — see
  §6.2. Using the worker's BIN would open the wrong app.
