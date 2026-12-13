import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('ADMIN'));

// Regional admins only see users in their region; super admin (no region) sees all
const regionFilter = (req) => (req.user.region ? { region: req.user.region } : {});

const log = (actorId, action, target) =>
  prisma.activityLog.create({ data: { actorId, action, target } });

// --- Patient registrations ---
router.get('/registrations', async (req, res) => {
  const users = await prisma.user.findMany({
    where: { role: 'PATIENT', status: 'PENDING', ...regionFilter(req) },
    select: { id: true, name: true, email: true, phone: true, region: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  });
  res.json(users);
});

const findPatient = (req) =>
  prisma.user.findFirst({ where: { id: req.params.id, role: 'PATIENT', ...regionFilter(req) } });
const findWorker = (req, id) =>
  prisma.user.findFirst({ where: { id, role: 'HEALTHCARE_WORKER', status: 'APPROVED', ...regionFilter(req) } });

// Assign (or unassign with null). Prescriptions still waiting for review follow the patient.
async function assignWorker(adminId, patientId, hcwId) {
  await prisma.user.update({ where: { id: patientId }, data: { assignedHcwId: hcwId } });
  await prisma.prescription.updateMany({ where: { patientId, status: 'FLAGGED' }, data: { assignedHcwId: hcwId } });
  await log(adminId, hcwId ? 'PATIENT_ASSIGNED' : 'PATIENT_UNASSIGNED', patientId);
}

// Approve, optionally assigning a healthcare worker in the same step
router.patch('/registrations/:id/approve', async (req, res) => {
  const user = await findPatient(req);
  if (!user) return res.status(404).json({ error: 'Patient not found' });

  let hcwId = null;
  if (req.body?.hcwId) {
    const worker = await findWorker(req, req.body.hcwId);
    if (!worker) return res.status(400).json({ error: 'Healthcare worker not found' });
    hcwId = worker.id;
  }
  await prisma.user.update({ where: { id: user.id }, data: { status: 'APPROVED' } });
  await log(req.user.id, 'PATIENT_APPROVED', user.id);
  if (hcwId) await assignWorker(req.user.id, user.id, hcwId);
  res.json({ message: 'Patient approved' });
});

router.patch('/registrations/:id/reject', async (req, res) => {
  const user = await findPatient(req);
  if (!user) return res.status(404).json({ error: 'Patient not found' });
  await prisma.user.update({ where: { id: user.id }, data: { status: 'REJECTED' } });
  await log(req.user.id, 'PATIENT_REJECTED', user.id);
  res.json({ message: 'Patient rejected' });
});

// --- Assignments ---
router.get('/workers', async (req, res) => {
  res.json(await prisma.user.findMany({
    where: { role: 'HEALTHCARE_WORKER', status: 'APPROVED', ...regionFilter(req) },
    select: { id: true, name: true, email: true, region: true, workPhone: true, availability: true, _count: { select: { patients: true } } },
    orderBy: { name: 'asc' },
  }));
});

// Every approved patient with their worker (unassigned ones first)
router.get('/assignments', async (req, res) => {
  const rows = await prisma.user.findMany({
    where: { role: 'PATIENT', status: 'APPROVED', ...regionFilter(req) },
    select: { id: true, name: true, email: true, region: true, createdAt: true, assignedHcw: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(rows.sort((a, b) => Number(!!a.assignedHcw) - Number(!!b.assignedHcw)));
});

router.patch('/patients/:id/assign', async (req, res) => {
  const patient = await findPatient(req);
  if (!patient || patient.status !== 'APPROVED') return res.status(404).json({ error: 'Approved patient not found' });

  let hcwId = null;
  if (req.body?.hcwId) {
    const worker = await findWorker(req, req.body.hcwId);
    if (!worker) return res.status(400).json({ error: 'Healthcare worker not found' });
    hcwId = worker.id;
  }
  await assignWorker(req.user.id, patient.id, hcwId);
  res.json({ message: hcwId ? 'Assigned' : 'Unassigned' });
});

// --- Healthcare workers ---
const hcwSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  region: z.string().optional(),
  workPhone: z.string().regex(/^\+?[0-9\s-]{8,16}$/, 'Enter a valid phone number').transform((v) => v.replace(/[\s-]/g, '')).optional(),
  availability: z.string().max(80).optional(),
});

router.post('/healthcare-workers', async (req, res) => {
  const parsed = hcwSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const exists = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (exists) return res.status(409).json({ error: 'Email already in use' });

  const tempPassword = crypto.randomBytes(6).toString('base64url'); // e.g. "aB3dE9xQ"
  const hcw = await prisma.user.create({
    data: {
      ...parsed.data,
      region: parsed.data.region ?? req.user.region ?? null,
      passwordHash: await bcrypt.hash(tempPassword, 10),
      role: 'HEALTHCARE_WORKER',
      status: 'APPROVED',
      mustChangePassword: true,
    },
  });
  await log(req.user.id, 'HCW_CREATED', hcw.id);

  // TODO: email the credentials to the worker (Nodemailer / Resend).
  // For now the temp password is returned so you can test.
  res.status(201).json({ id: hcw.id, email: hcw.email, tempPassword });
});

// --- All users ---
router.get('/users', async (req, res) => {
  const { role, status } = req.query;
  const users = await prisma.user.findMany({
    where: { ...(role && { role }), ...(status && { status }), ...regionFilter(req) },
    select: { id: true, name: true, email: true, role: true, status: true, region: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(users);
});

// --- Dashboard stats ---
router.get('/stats', async (req, res) => {
  const where = regionFilter(req);
  const [byRole, byStatus, flagged, recent] = await Promise.all([
    prisma.user.groupBy({ by: ['role'], where, _count: true }),
    prisma.user.groupBy({ by: ['status'], where, _count: true }),
    prisma.prescription.count({ where: { status: 'FLAGGED' } }),
    prisma.activityLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
  ]);
  res.json({ byRole, byStatus, flaggedPrescriptions: flagged, recentActivity: recent });
});

export default router;
