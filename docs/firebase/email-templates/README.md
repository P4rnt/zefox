# Firebase email templates — Personal Life OS by Zefox

Where to paste: **Firebase Console → Authentication → Templates** (or the direct link
https://console.firebase.google.com/project/zefox-1e193/authentication/emails).
Click each template → paste the **Subject** and **Message body** → Save.

The `{{...}}` placeholders are Firebase's own variables — keep them as they are.
Starter plan does not support changing the sender name/address (`noreply@zefox-1e193.firebaseapp.com`),
but you can change everything below inside the email. To send from your own address later, add a custom
SMTP provider (e.g. Brevo/Resend) in Firebase → Authentication → Templates → SMTP settings.

---

## 1. Email address verification — `verification.html`

**Subject:**
```
Verify your email for Zefox — your Personal Life OS is one tap away
```

**Message body:** copy everything from `verification.html` below.

---

## 2. Password reset — `password-reset.html`

**Subject:**
```
Reset your Personal Life OS password
```

**Message body:** copy everything from `password-reset.html` below.

---

## 3. Email address change — `email-change.html`

**Subject:**
```
Confirm your new email for Personal Life OS by Zefox
```

**Message body:** copy everything from `email-change.html` below.

---

## Notes
- The verification link in the email points to Firebase's action handler which then redirects back to
  `https://p4rnt.github.io/zefox/verify.html` (that's the `url` we send from the signup code).
- Keep the footer's Data Fiduciary line ("Zefox") — it matches our privacy policy.
- No tracking pixels, no ads in emails — only our own product description.
