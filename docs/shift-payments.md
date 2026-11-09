# Paying workers for a shift — mobile

The employer's pay-out screen. Two endpoints: one lists who is owed what and where to send
it, the other records what was actually sent.

The app generates the VietQR code itself from the bank details returned here — the backend
never builds a QR.

---

## 1. The flow

```
open the shift's payment screen
  → GET /shifts/{shiftId}/payments        who to pay, how much is left, bank details
  → per worker: build a VietQR from bank.bin + account.number + amount
  → employer scans it in their banking app and transfers
  → POST /shifts/{shiftId}/payments       record what was sent
  → refetch, or apply the returned payment object locally
```

The amount is **editable**. `remainingAmount` is the default your input starts at; the
employer can type anything else. What you send back in step 4 is what actually left their
account.

Both endpoints require auth and **the caller must own the job** the shift belongs to —
`403 Not your shift` otherwise.

---

## 2. `GET /shifts/:shiftId/payments`

```jsonc
GET /shifts/34920c20-…/payments
→ 200
{
  "shift": {
    "id": "34920c20-…",
    "title": "Ca tối",
    "startTime": "2026-09-05T11:00:00.000Z",
    "endTime": "2026-09-05T15:00:00.000Z",
    "paymentAmount": 300000,
    "jobId": "1d5f…",
    "jobTitle": "Phục vụ quán cà phê"
  },
  "workers": [
    {
      "user": { "id": "u1", "name": "Nguyễn A", "username": "nguyena", "image": "https://…" },
      "status": "confirmed",
      "payment": {
        "defaultAmount": 300000,
        "transferredAmount": 100000,
        "remainingAmount": 200000,
        "paymentStatus": "partial"
      },
      "bankAccount": {
        "id": "ba1",
        "number": "0123456789",
        "bank": {
          "bin": "970436",
          "code": "VCB",
          "shortName": "Vietcombank",
          "name": "Ngân hàng TMCP Ngoại Thương Việt Nam",
          "logo": "https://…"
        }
      }
    }
  ],
  "totals": {
    "workers": 3,
    "defaultAmount": 900000,
    "transferredAmount": 100000,
    "remainingAmount": 800000
  }
}
```

### Who is in the list

Only workers **actually on the shift**: status `approved` or `confirmed`, and not left,
denied or removed. Pending applicants are excluded — they were never taken on. Sorted by
name.

### The money fields

| Field | Meaning |
|---|---|
| `defaultAmount` | The shift's `paymentAmount`. What one worker is owed by default |
| `transferredAmount` | What has actually been sent to this worker for this shift, cumulative |
| `remainingAmount` | `defaultAmount − transferredAmount`, floored at 0 |
| `paymentStatus` | `unpaid` \| `partial` \| `paid` |

All are plain numbers in **VND** — no decimals, no currency string, no formatting. Format
for display yourself.

**`defaultAmount` can be `0`.** `shifts.paymentAmount` is nullable — a shift can be posted
without a figure, and the employer decides on the day. When it is 0, `remainingAmount` is
0 too: pre-fill nothing and make the employer type the amount. Do not render "0đ owed" as
if the worker is settled.

**`paymentStatus` is stored, not computed on read.** Usually it follows the arithmetic
(`transferred >= default` → `paid`), but an employer can mark someone `paid` after
agreeing a different figure or settling part of it in cash. **Trust `paymentStatus` over
your own comparison** — if it says `paid` while `remainingAmount` is 200000, the employer
has decided that worker is done.

### `bankAccount` can be `null`

The worker has not set a default bank account. You cannot generate a QR for them.

Show them in the list with a clear "chưa có tài khoản ngân hàng" state and no pay button —
**do not hide them**, or the employer will not know who they still owe. Offer a "nhắc"
action if you have one (there is no endpoint for that yet; ask backend if you want one).

---

## 3. Building the VietQR

Everything you need is in `bankAccount`:

```
bin    = bankAccount.bank.bin      // "970436" — the acquirer id VietQR keys on
number = bankAccount.number        // "0123456789"
amount = whatever the employer typed, defaulting to payment.remainingAmount
```

### Quick-link image (simplest)

```
https://img.vietqr.io/image/{BIN}-{ACCOUNT}-compact2.png?amount={AMOUNT}&addInfo={INFO}&accountName={NAME}
```

```ts
const qr = `https://img.vietqr.io/image/${bank.bin}-${account.number}-compact2.png`
  + `?amount=${amount}`
  + `&addInfo=${encodeURIComponent(addInfo)}`
  + `&accountName=${encodeURIComponent(worker.name)}`
```

- **`amount` must be an integer with no separators** — `200000`, never `200.000` or
  `200,000`.
- **URL-encode `addInfo` and `accountName`.** Vietnamese names contain diacritics and
  spaces; an unencoded one produces a broken QR.
- Templates: `compact2` (details + logo), `compact`, `qr_only`, `print`.

### Generating locally

If you already have a VietQR/EMVCo library, generate offline instead — it works without a
network round trip and does not leak account numbers to a third-party image host. Same
inputs; the BIN is the acquirer id.

### `addInfo` — the transfer description

Suggested: `{shift.jobTitle} {dd/MM}` — e.g. `Phục vụ quán cà phê 05/09`. Keep it short and
ASCII-safe where you can; some banks mangle diacritics in the description field.

This is what the worker sees on their statement, so make it identify the shift.

---

## 4. `POST /shifts/:shiftId/payments`

Record a transfer **after** it has actually happened.

```jsonc
POST /shifts/34920c20-…/payments
{ "userId": "u1", "amount": 200000 }

→ 200
{
  "userId": "u1",
  "payment": {
    "defaultAmount": 300000,
    "transferredAmount": 300000,
    "remainingAmount": 0,
    "paymentStatus": "paid"
  }
}
```

### `amount` is a delta, not a total

**It is added to what is already recorded.** Sending 200000 when 100000 is on file makes
the total 300000, not 200000.

This is the most important thing to get right. Two consequences:

- **Never send `remainingAmount` as a "set" value** — send what this transfer moved.
- **Do not retry blindly.** A retried request adds the amount a second time. If a request
  times out, refetch the list and check `transferredAmount` before sending again.

Negative amounts are allowed so a mistake can be corrected — send `-100000` to undo an
over-recorded transfer. The running total can never go below zero (`400 negative-total`).

### `status` — overriding the arithmetic

```jsonc
{ "userId": "u1", "amount": 50000, "status": "paid" }
```

Optional. Use it when the numbers cannot express the truth — the employer agreed a lower
figure, or paid part in cash, and wants the worker marked settled anyway. Omit it and the
status is derived:

| Condition | Derived status |
|---|---|
| `transferred <= 0` | `unpaid` |
| `0 < transferred < default` | `partial` |
| `transferred >= default` (and default > 0) | `paid` |

Offer this as an explicit "đánh dấu đã trả xong" action, not as something that fires
automatically.

### Errors

```jsonc
→ 400 { "error": "worker-not-on-shift", "message": "Người này không có trong ca làm" }
→ 400 { "error": "negative-total",      "message": "Tổng số tiền đã chuyển không thể nhỏ hơn 0" }
→ 403 { "message": "Not your shift" }
→ 404 { "message": "Shift not found" }
```

`worker-not-on-shift` also fires when the worker **left or was removed after you loaded
the list** — refetch and re-render rather than showing it as a validation error on the
amount field.

`message` is localised; send `x-locale: en` for English.

---

## 5. Building the screen

```
Header:  shift title, date/time, totals
         "Đã trả 100.000đ / 900.000đ · còn 800.000đ"

Per worker row:
  avatar, name
  paymentStatus chip:  unpaid (grey) · partial (amber) · paid (green)
  "Còn 200.000đ" or "Đã trả đủ"
  bank: "Vietcombank · 0123456789"   ← from bankAccount, or the missing-account state
  [Trả] → opens the pay sheet
```

**Pay sheet**

1. Amount input, pre-filled with `payment.remainingAmount`, editable, integer VND.
2. QR rendered from the current amount — **re-render as the amount changes**, or the
   employer scans a code for the old figure.
3. Bank name, account number, and a copy button for each — a QR is not always scannable,
   and some employers prefer to type.
4. "Tôi đã chuyển" → `POST` with the amount shown, then close.

**Confirm before recording.** The button means "I have already transferred this", not "send
money" — word it so nobody taps it expecting the app to move funds. The app never touches
money; it only records what the employer did in their banking app.

**After recording**, use the returned `payment` object to update that row in place. Refetch
the whole list only if you also want the totals to move.

**Ordering.** Workers come back sorted by name. If you want unpaid first, sort client-side
on `paymentStatus`.

---

## 6. "Continue on desktop" — the share link

Paying a dozen people from a phone is miserable. The employer can mint a link, open it on a
computer next to their banking tab, and work through the same list there.

### `POST /shifts/:shiftId/payments/link`

No body.

```jsonc
POST /shifts/34920c20-…/payments/link
→ 200
{
  "token": "bd13c8fc55bcf4f8579ee4466c53f2d6",
  "url": "https://jobfling.com/shift-payments/bd13c8fc55bcf4f8579ee4466c53f2d6",
  "expiresInHours": 12
}
```

**Use `url` as given.** Do not build it yourself from the token — the path lives on the
backend, so a hand-assembled URL breaks the day the website changes it.

The link carries the employer's authority: whoever opens it sees the same list and can
record the same payments, with no login. It is checked against the shift at mint time, so
it can never grant more than the employer already had.

`403 Not your shift` if they do not own the job. `404 Shift not found` otherwise.

### What to do with it

Show a share sheet — the natural destinations are the employer messaging it to themselves,
or a QR they scan with the desktop's camera. **Say the two things that matter next to it:**

- it expires in `expiresInHours` hours,
- **anyone who opens it can see workers' bank account numbers and record payments.**

That second one is not boilerplate. Treat the link like a password in the UI: no
auto-posting to a group chat, no "share to everyone" default.

Each call mints a **new** token; the old one keeps working until it expires or is revoked.
Do not mint one per screen render — mint on tap.

### `DELETE /shifts/:shiftId/payments/link/:token`

```jsonc
DELETE /shifts/34920c20-…/payments/link/bd13c8fc…
→ 200 { "revoked": true }
```

`revoked: false` means the token was already gone, or is not theirs — either way there is
nothing live any more, so treat both as success in the UI.

Offer this wherever you showed the link ("thu hồi liên kết"). Keep the token in local state
after minting so you can revoke the one you just handed out; there is no endpoint to list
outstanding links.

---

## 7. Checklist

1. `GET /shifts/{id}/payments` on open; branch on `bankAccount === null`.
2. Pre-fill from `remainingAmount`, let the employer edit, re-render the QR on change.
3. Amounts are integer VND — no separators in the QR URL, encode `addInfo` and
   `accountName`.
4. `POST` the **delta**, not the total, and only after the transfer really happened.
5. Do not auto-retry a failed `POST` — refetch and check `transferredAmount` first.
6. Trust `paymentStatus` over comparing the numbers yourself.
7. Treat `defaultAmount: 0` as "employer must type the amount", not "nothing owed".
8. For "continue on desktop": `POST …/payments/link`, share `url` verbatim, and warn that
   whoever opens it sees bank account numbers. Keep the token so it can be revoked.
