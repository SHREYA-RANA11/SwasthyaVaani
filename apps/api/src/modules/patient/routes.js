import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('PATIENT'));

router.get('/tips', async (req, res) => {
  res.json(await prisma.healthTip.findMany({
    where: { patientId: req.user.id },
    select: { id: true, content: true, createdAt: true, hcw: { select: { name: true } } },
    orderBy: { createdAt: 'desc' }, take: 10,
  }));
});

router.get('/prescriptions', async (req, res) => {
  res.json(await prisma.prescription.findMany({
    where: { patientId: req.user.id },
    select: {
      id: true,
      imageUrl: true,
      status: true,
      confidence: true,
      ocrText: true,
      extracted: true,
      patientMessage: true,
      warnings: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
  }));
});

// "Your healthcare worker" card
router.get('/care-team', async (req, res) => {
  const me = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { assignedHcw: { select: { name: true, workPhone: true, availability: true } } },
  });
  const pendingRequest = await prisma.callRequest.findFirst({
    where: { patientId: req.user.id, status: 'PENDING' },
    select: { id: true, reason: true, urgency: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ worker: me.assignedHcw, pendingRequest });
});

const callSchema = z.object({
  reason: z.string().min(3).max(300),
  urgency: z.enum(['NORMAL', 'URGENT']).default('NORMAL'),
});

router.post('/call-requests', async (req, res) => {
  const parsed = callSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const me = await prisma.user.findUnique({ where: { id: req.user.id }, select: { assignedHcwId: true } });
  if (!me.assignedHcwId) return res.status(400).json({ error: 'No healthcare worker has been assigned to you yet.' });

  const pending = await prisma.callRequest.findFirst({ where: { patientId: req.user.id, status: 'PENDING' } });
  if (pending) return res.status(409).json({ error: 'You already have a call back request waiting.' });

  await prisma.callRequest.create({ data: { ...parsed.data, patientId: req.user.id, hcwId: me.assignedHcwId } });
  res.status(201).json({ message: 'Call back requested' });
});

export default router;
