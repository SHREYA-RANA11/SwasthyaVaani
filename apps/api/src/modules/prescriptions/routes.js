import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { prisma } from '../../db.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { extractPrescription, ocrEnabled } from '../../lib/ocr.js';

const router = Router();
router.use(requireAuth);

// Prescription photos are private health data: stored on disk, served only through the checked route below
export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}.${EXT[file.mimetype]}`),
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (EXT[file.mimetype] ? cb(null, true) : cb(new Error('Please upload a JPG, PNG or WebP image.'))),
});
const uploadOne = (req, res, next) =>
  upload.single('image')(req, res, (err) =>
    err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'That image is too large (maximum 8 MB).' : err.message }) : next()
  );

// Patient uploads a prescription photo
router.post('/', requireRole('PATIENT'), uploadOne, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please choose an image.' });
  }

  const me = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      assignedHcwId: true,
      language: true,
    },
  });

  let result = null;

  if (ocrEnabled()) {
    try {
      result = await extractPrescription(
        await fs.promises.readFile(req.file.path),
        req.file.mimetype,
        me?.language || 'en'
      );
    } catch (err) {
      console.error('Prescription OCR failed:', err.message);
    }
  }

  const id = path.basename(
    req.file.filename,
    path.extname(req.file.filename)
  );

  const rx = await prisma.prescription.create({
    data: {
      id,
      patientId: req.user.id,
      imageUrl: req.file.filename,
      ocrText: result?.ocrText ?? null,
      extracted: result?.medicines ?? [],
      patientMessage: result?.patientMessage ?? null,
      warnings: result?.warnings ?? [],
      confidence: result?.confidence ?? null,
      status: 'FLAGGED',
      assignedHcwId: me?.assignedHcwId ?? null,
    },
  });

  const message = result
    ? 'Prescription read. Your explanation is ready and sent to your healthcare worker for review.'
    : 'Prescription saved. Automatic reading was unavailable; your healthcare worker can review it.';

  res.status(201).json({
    id: rx.id,
    status: rx.status,
    message,
    ocrText: rx.ocrText,
    patientMessage: rx.patientMessage,
    medicines: rx.extracted,
    warnings: rx.warnings,
    confidence: rx.confidence,
  });
});

// Image access: the patient, their assigned worker, or an admin
router.get('/:id/image', async (req, res) => {
  const rx = await prisma.prescription.findUnique({
    where: { id: req.params.id },
    include: { patient: { select: { assignedHcwId: true } } },
  });
  if (!rx) return res.status(404).json({ error: 'Not found' });

  const u = req.user;
  const allowed =
    u.role === 'ADMIN' ||
    rx.patientId === u.id ||
    (u.role === 'HEALTHCARE_WORKER' && (rx.assignedHcwId === u.id || rx.patient.assignedHcwId === u.id));
  if (!allowed) return res.status(403).json({ error: 'Forbidden' });

  res.sendFile(path.join(UPLOAD_DIR, path.basename(rx.imageUrl)));
});

export default router;
