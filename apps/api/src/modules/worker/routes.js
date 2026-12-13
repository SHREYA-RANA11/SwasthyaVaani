import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { medicationSchema, createMedicationWithReminders } from '../../lib/schedule.js';

const router = Router();
router.use(requireAuth, requireRole('HEALTHCARE_WORKER'));

const log = (actorId, action, target) => prisma.activityLog.create({ data: { actorId, action, target } });

// A worker can only ever touch patients the admin assigned to them
const findPatient = (req, select) =>
  prisma.user.findFirst({ where: { id: req.params.id, role: 'PATIENT', status: 'APPROVED', assignedHcwId: req.user.id }, select });

// ---- Review queue: flagged prescriptions of MY patients ----
router.get('/prescriptions', async (req, res) => {
  res.json(await prisma.prescription.findMany({
    where: { status: 'FLAGGED', assignedHcwId: req.user.id },
    include: {
      patient: {
        select: { id: true, name: true, language: true }
      }
    },
    orderBy: { createdAt: 'asc' },
  }));
});

router.post('/prescriptions/:id/verify', async (req, res) => {
  const payload = z.object({
    medicines: z.array(z.record(z.unknown())).min(1).max(20),
  }).safeParse(req.body);

  if (!payload.success) {
    return res.status(400).json({ error: payload.error.flatten() });
  }

  const rx = await prisma.prescription.findFirst({
    where: {
      id: req.params.id,
      status: 'FLAGGED',
      assignedHcwId: req.user.id,
    },
  });

  if (!rx) {
    return res.status(404).json({
      error: 'Prescription not found or already verified',
    });
  }

  const extracted = Array.isArray(rx.extracted) ? rx.extracted : [];

  const medicines = [];

  for (const item of payload.data.medicines) {
    const parsedMedicine = medicationSchema.safeParse(item);

    if (!parsedMedicine.success) {
      return res.status(400).json({
        error: parsedMedicine.error.flatten(),
      });
    }

    medicines.push({
      ...parsedMedicine.data,
      sourceIndex: item.sourceIndex,
    });
  }

  if (extracted.length > 0) {
    const submittedIndexes = medicines
      .filter((m) => m.sourceIndex !== undefined)
      .map((m) => m.sourceIndex);

    const validIndexes = submittedIndexes.every(
      (index) =>
        Number.isInteger(index) &&
        index >= 0 &&
        index < extracted.length
    );

    if (!validIndexes) {
      return res.status(400).json({
        error: 'Invalid extracted medicine reference.',
      });
    }

    if (
      new Set(submittedIndexes).size !== submittedIndexes.length
    ) {
      return res.status(400).json({
        error: 'An extracted medicine was submitted more than once.',
      });
    }

    const missingIndexes = extracted
      .map((_, index) => index)
      .filter((index) => !submittedIndexes.includes(index));

    if (missingIndexes.length > 0) {
      return res.status(400).json({
        error: 'Every AI-extracted medicine must be reviewed before verification.',
        missingMedicines: missingIndexes.map((index) => ({
          index,
          name: extracted[index]?.name || 'Unidentified medicine',
        })),
      });
    }
  }

await prisma.$transaction(async (tx) => {
  for (const medicine of medicines) {
    const { sourceIndex, ...scheduleMedicine } = medicine;

    await createMedicationWithReminders(
      rx.patientId,
      scheduleMedicine,
      rx.id,
      tx
    );
  }

  await tx.prescription.update({
    where: { id: rx.id },
    data: {
      status: 'VERIFIED',
      verifiedAt: new Date(),
    },
  });

  await tx.activityLog.create({
    data: {
      actorId: req.user.id,
      action: 'PRESCRIPTION_VERIFIED',
      target: rx.id,
    },
  });
});

  res.json({ message: 'Prescription verified' });
});

// ---- My patients ----
router.get('/patients', async (req, res) => {
  res.json(await prisma.user.findMany({
    where: { role: 'PATIENT', status: 'APPROVED', assignedHcwId: req.user.id },
    select: { id: true, name: true, email: true, phone: true, region: true, language: true, _count: { select: { medications: true } } },
    orderBy: { name: 'asc' },
  }));
});

router.get('/patients/:id', async (req, res) => {
  const patient = await findPatient(req, {
    id: true, name: true, email: true, phone: true, region: true, language: true,
    medications: { where: { OR: [{ endDate: null }, { endDate: { gte: new Date() } }] }, orderBy: { startDate: 'desc' } },
    notesReceived: {
      select: { id: true, note: true, nextFollowUpAt: true, createdAt: true, hcw: { select: { name: true } } },
      orderBy: { createdAt: 'desc' }, take: 20,
    },
    tipsReceived: { select: { id: true, content: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 20 },
  });
  if (!patient) return res.status(404).json({ error: 'Patient not found' });
  res.json(patient);
});

const noteSchema = z.object({ note: z.string().min(2).max(1000), nextFollowUpAt: z.string().datetime().optional() });
router.post('/patients/:id/notes', async (req, res) => {
  const parsed = noteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const patient = await findPatient(req, { id: true });
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  const { nextFollowUpAt, ...rest } = parsed.data;
  await prisma.followUpNote.create({
    data: { ...rest, hcwId: req.user.id, patientId: patient.id, nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt) : null },
  });
  res.status(201).json({ message: 'Note saved' });
});

router.post('/patients/:id/tips', async (req, res) => {
  const parsed = z.object({ content: z.string().min(3).max(500) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const patient = await findPatient(req, { id: true });
  if (!patient) return res.status(404).json({ error: 'Patient not found' });

  await prisma.healthTip.create({ data: { content: parsed.data.content, hcwId: req.user.id, patientId: patient.id } });
  res.status(201).json({ message: 'Tip sent' });
});

// ---- Follow-ups ----
router.get('/follow-ups', async (req, res) => {
  res.json(await prisma.followUpNote.findMany({
    where: { hcwId: req.user.id, nextFollowUpAt: { not: null } },
    select: { id: true, note: true, nextFollowUpAt: true, patient: { select: { id: true, name: true } } },
    orderBy: { nextFollowUpAt: 'asc' }, take: 50,
  }));
});

router.patch('/follow-ups/:id/done', async (req, res) => {
  const r = await prisma.followUpNote.updateMany({ where: { id: req.params.id, hcwId: req.user.id }, data: { nextFollowUpAt: null } });
  if (!r.count) return res.status(404).json({ error: 'Follow-up not found' });
  res.json({ message: 'Marked done' });
});

// ---- Call back requests from my patients (urgent first) ----
router.get('/call-requests', async (req, res) => {
  res.json(await prisma.callRequest.findMany({
    where: { hcwId: req.user.id, status: 'PENDING' },
    select: { id: true, reason: true, urgency: true, createdAt: true, patient: { select: { id: true, name: true, phone: true } } },
    orderBy: [{ urgency: 'desc' }, { createdAt: 'asc' }],
  }));
});

router.patch('/call-requests/:id/done', async (req, res) => {
  const r = await prisma.callRequest.updateMany({ where: { id: req.params.id, hcwId: req.user.id }, data: { status: 'DONE', doneAt: new Date() } });
  if (!r.count) return res.status(404).json({ error: 'Request not found' });
  res.json({ message: 'Marked done' });
});

export default router;
