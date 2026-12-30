# Deploying Bubbles and Barks (Vercel + Neon)

The site runs on **Vercel** (hosting) with a **Neon** Postgres database. Do the
steps in this order: the database must exist and be set up *before* the first
Vercel deploy, because the build reads the opening hours from it.

Never paste passwords, database URLs or tokens into the repo or into chat.

## 1. Create the database (Neon)

1. Sign up at <https://neon.tech> and create a project. Pick the **Europe
   (London)** region if offered, so it is near the site's visitors.
2. Open the project's **Connect** panel. You need two connection strings:
   - **Pooled** (the host contains `-pooler`): used by the live site.
   - **Direct** (no `-pooler`): used for one-off setup commands from your
     computer.
   Both end in `?sslmode=require`; keep that.

## 2. Set up the database from your computer

In a PowerShell terminal in the project folder. The shell variable only lasts
for this terminal window and overrides `.env`, so your local database is not
touched.

```powershell
$env:DATABASE_URL = 'PASTE-THE-DIRECT-URL-HERE'   # single quotes!

npm run db:deploy      # creates all the tables
npm run db:seed        # adds the services and placeholder opening hours

Remove-Item Env:DATABASE_URL
```

Then create the owner's admin login with the guided command. It asks for the
database address and a password and hides what you type, so nothing needs
quoting and nothing is left in your terminal history:

```powershell
npm run make-admin:live
```

The admin account is created already verified. Use a fresh password (not one
that has been shared in chat).

## 3. Deploy on Vercel

1. Vercel dashboard → **Add New… → Project** → import the GitHub repo
   `dog-grooming-website` (allow Vercel to access it when asked).
2. Framework preset: **Next.js** (detected automatically). Leave build
   settings alone.
3. Before pressing Deploy, open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the **pooled** Neon URL |
   | `AUTH_SECRET` | a new random value (below) |
   | `MS_CLIENT_ID` | the Microsoft app's client ID |
   | `MS_REFRESH_TOKEN` | the current token from your local `.env` |

   Generate `AUTH_SECRET` with:
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
   (do not reuse the local one).

4. Press **Deploy**. The first build takes a couple of minutes.

`AUTH_URL` is optional on Vercel: emailed links use the project's production
address automatically. Set `AUTH_URL` (to the full `https://…` address) once
you add a custom domain.

## 4. Check it works

1. Open the Vercel address. Browse the home page, services and gallery.
2. Log in as the admin → **Appointment Times** → open a few real times.
3. Register a test customer, confirm the email arrives, and make a booking.
4. In Admin, confirm the booking and check the customer email.

Keep test emails few: Microsoft suspended the sending account once already.

## 5. Later

- **Custom domain:** Vercel project → Settings → Domains. Then set `AUTH_URL`.
- **Emails (Resend):** every email the site sends (confirm your email,
  booking updates, and the signed consent PDF and contact messages sent to
  the owner) goes through Resend from the website's own domain. Outlook-sent
  mail linking to a brand-new domain was being held back, and an email from
  the owner's Outlook account to herself only appeared in Sent Items, never
  her inbox. Set these in Vercel: `SMTP_HOST` = `smtp.resend.com`,
  `SMTP_PORT` = `465`, `SMTP_USER` = `resend`, `SMTP_PASS` = a Resend API key
  with Sending access, and
  `EMAIL_FROM` = `"Bubbles and Barks" <no-reply@bubblesandbarkscarryduff.app>`.
  The domain must show as Verified in Resend (its DNS records are added in
  Vercel). Never send test emails to made-up addresses: Resend can shut an
  account down if more than 4% of emails bounce.
- **Salon address:** set `BUSINESS_VISIT_ADDRESS` in Vercel to the full street
  address. It only appears in booking confirmation emails. Don't write it into
  the code or this repo: it is a home address. Redeploy after changing it.
- **Microsoft (fallback only):** `MS_CLIENT_ID` and `MS_REFRESH_TOKEN` are
  only used if the Resend settings are missing. The token expires after 90
  days without use; if you ever need that fallback, run
  `node scripts/get-microsoft-refresh-token.mjs <client-id>` and update
  `MS_REFRESH_TOKEN` in Vercel, then redeploy.
- **Database changes:** after a schema change, run `npm run db:deploy:live`
  (it asks for the Neon direct address, hidden) BEFORE merging the code, so
  the live site never runs ahead of its database.
- **Deleting test accounts:** `npm run delete-customers:live` lists the
  customer accounts on the live database (asks for the Neon direct address,
  hidden), lets you pick some, and deletes them with their dogs, bookings,
  consent forms, reviews and contact messages. It never touches admin
  accounts and skips anyone with payment records. For old customers, use the
  Admin "Old records" page instead.
- **Terms and consent wording** lives in `src/data/consent.ts`. Change
  `CONSENT_VERSION` whenever the wording changes; every booking stores the
  exact wording it was signed under.
- **Plans:** Vercel's free Hobby plan is for personal, non-commercial use. A
  site that takes real bookings for a business should be on a paid plan
  (check the current terms on Vercel's pricing page).
