# Swasthyavani: Run Guide

Follow these steps in order. It takes about 15 minutes the first time.

## 1. What you need

- **Node.js 18 or newer** (check with `node -v`). Download from https://nodejs.org
- **A PostgreSQL database.** Pick one:
  - **Neon (easiest, free, no install):** sign up at https://neon.tech, create a project, and copy the connection string.
  - **Local PostgreSQL:** install it, then create a database: `createdb swasthyavani`
- A code editor (VS Code) and two terminal windows.

## 2. Start the backend (terminal 1)

```bash
cd apps/api
npm install
cp .env.example .env
```

Open `apps/api/.env` and set:

```
DATABASE_URL="paste your Neon string, or postgresql://postgres:YOURPASSWORD@localhost:5432/swasthyavani"
JWT_SECRET="any long random text, for example 40 random characters"
```

Leave `OPENAI_API_KEY` empty for now (see step 6). Then:

```bash
npx prisma migrate dev --name init     # creates all the tables
npm run db:seed                        # creates the admin account
npm run db:seed:demo                   # optional: demo worker, patients, prescription
npm run dev
```

Check it works: open http://localhost:5000/api/health. You should see `{"app":"Swasthyavani API","ok":true}`.

> If you already ran an older version and `migrate dev` asks about changes, accept it. In development you can also reset with `npx prisma migrate reset`.

## 3. Start the web app (terminal 2)

```bash
cd apps/web
npm install
npm run dev
```

Open http://localhost:5173

## 4. Accounts to sign in with

| Role | Email | Password |
|---|---|---|
| Admin | admin@swasthyavani.com | Admin@12345 (or what you set in `.env`) |
| Healthcare worker | worker@swasthyavani.com | Worker@123 |
| Patient (has a worker) | patient@swasthyavani.com | Patient@123 |
| Patient (no worker yet) | asha@swasthyavani.com | Patient@123 |

The last three exist only if you ran `npm run db:seed:demo`. They are for development only.

## 5. Try the whole flow (about 5 minutes)

1. **Register a new patient** at /register. Then try to sign in: you will be told the account is pending.
2. **Sign in as admin.** Under **Registrations**, choose a healthcare worker from the dropdown and click **Approve**.
3. Under **Assignments**, see every patient and change who looks after them. Try assigning Asha to Meera Shah.
4. Under **Add worker**, create a new worker with a work phone. Copy the temporary password.
5. **Sign in as that worker.** You are forced to choose a new password first.
6. **Sign in as patient@swasthyavani.com.** You see "Your healthcare worker" with **Call**, **WhatsApp** and **Request a call back**. Send a call back request, marking it urgent.
7. **Sign in as worker@swasthyavani.com.**
   - **Call requests:** the urgent request is at the top. Mark it done.
   - **Review queue:** open the sample prescription, fix the medicine names (Metformn becomes Metformin), and click **Verify**.
   - **My patients:** open Ramesh, write a note with a follow-up date, and send a health tip.
8. Back as the patient: today's medicines appear with a **Taken** button, and the tip shows under "From your care team".

## 6. Turn on the prescription scanner (OpenAI)

1. Go to https://platform.openai.com/api-keys and create a key. The API needs a small prepaid balance (billing page). This is separate from a ChatGPT subscription. Each scan costs a small amount; see OpenAI's pricing page.
2. Open `apps/api/.env` and paste it:
   ```
   OPENAI_API_KEY="sk-..."
   OPENAI_MODEL="gpt-4o-mini"
   OCR_AUTO_APPROVE="false"
   ```
3. **Restart the backend** (Ctrl+C, then `npm run dev`). `.env` is only read at startup.
4. Sign in as a patient, click **Scan prescription**, and choose a clear photo of a prescription.

What happens next:
- The image is sent to OpenAI, which reads the medicines, doses, frequency and days.
- The result goes to the patient's assigned worker in the **Review queue**. Anything the model was unsure about is marked **Please double-check**.
- When the worker verifies, the medicines and reminders are created.

**No key, or the call fails?** Nothing breaks. The upload is saved and goes to the worker, who types the medicines in by hand.

**About `OCR_AUTO_APPROVE`:** `false` means a human always checks first. Set it to `true` only if you accept that clear scans (no uncertain medicines and confidence at or above `OCR_AUTO_THRESHOLD`) create the schedule automatically. The model's confidence is its own estimate, so for a health app I recommend leaving it `false`.

Never share your key or commit `.env` to GitHub (`.gitignore` already excludes it).

## 7. Who can see what

| | Patient | Healthcare worker | Admin |
|---|---|---|---|
| Own medicines and prescriptions | Yes | Only for assigned patients | No |
| Prescription photos | Own | Assigned patients only | Yes |
| Worker's work phone | Own worker only | n/a | Yes |
| Assign workers | No | No | Yes |

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `Can't reach database server` | Check `DATABASE_URL`. For local Postgres make sure it is running. For Neon copy the whole string. |
| Web page shows network errors or `ECONNREFUSED` | The backend is not running. Start it in terminal 1. |
| `Port 5000 is already in use` | Change `PORT` in `.env` **and** the proxy target in `apps/web/vite.config.js`. |
| Login says "Account is pending" | The admin has not approved it yet (step 5.2). |
| Scan says "Sent to your healthcare worker" but nothing was read | `OPENAI_API_KEY` is empty or wrong, or you did not restart. Check the backend terminal for `Prescription OCR failed`. |
| `401` from OpenAI in the terminal | The key is wrong or has no credit. |
| Prescription photo will not upload | Use JPG, PNG or WebP under 8 MB. |
| Reminders show in the wrong time | Set `TZ_OFFSET` in `.env` (default `+05:30`, India). |

## 9. Project map

```
apps/api/src
  index.js                 server setup
  middleware/auth.js       login check + role guards
  lib/schedule.js          builds reminders (used by patient, worker and scanner)
  lib/ocr.js               OpenAI prescription reader
  modules/auth             register, login, change password
  modules/admin            approvals, assignments, workers, stats
  modules/worker           review queue, patients, notes, tips, call requests
  modules/patient          care team, call requests, tips
  modules/medications      medicines, today's doses, taken
  modules/prescriptions    upload + private image access
apps/api/prisma            schema, seeds
apps/web/src/pages         Login, Register, Admin, Worker, PatientHome
```

## 10. Still to build

Reminder notifications (a scheduled job), AI medicine explanations, voice guidance, Hindi and Gujarati text, emailing worker credentials, and the Expo mobile app.
