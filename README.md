# Swasthyavani

A PERN-stack health app (PostgreSQL, Express, React, Node) with three roles:
**Admin**, **Healthcare Worker** and **Patient**. Each patient has a home healthcare worker
assigned by the admin, can call or request a call back, and can scan prescriptions that
OpenAI reads and a worker verifies.

**To run it, follow [RUN_GUIDE.md](RUN_GUIDE.md).**

## Main API routes

| Area | Routes |
|---|---|
| Auth | `POST /api/auth/register, /login, /change-password`, `GET /api/auth/me` |
| Admin | `GET /api/admin/registrations, /workers, /assignments, /users, /stats` |
| | `PATCH /api/admin/registrations/:id/approve` (optional `hcwId`), `/reject` |
| | `PATCH /api/admin/patients/:id/assign` (`hcwId` or null), `POST /api/admin/healthcare-workers` |
| Patient | `GET /api/patient/care-team, /tips, /prescriptions`, `POST /api/patient/call-requests` |
| Medicines | `POST/GET /api/medications`, `GET /today`, `PATCH /reminders/:id/taken`, `DELETE /:id` |
| Prescriptions | `POST /api/prescriptions` (image, patient), `GET /api/prescriptions/:id/image` (private) |
| Worker | `GET /api/worker/prescriptions, /patients, /patients/:id, /follow-ups, /call-requests` |
| | `POST /api/worker/prescriptions/:id/verify`, `/patients/:id/notes`, `/patients/:id/tips` |
| | `PATCH /api/worker/follow-ups/:id/done`, `/call-requests/:id/done` |
