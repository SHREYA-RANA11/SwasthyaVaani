
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { generateAssistantReply } from '../../lib/assistant.js';

const router = Router();

router.use(requireAuth, requireRole('PATIENT'));

const chatSchema = z.object({
  message: z.string().trim().min(1).max(3000),
  language: z.enum(['en', 'hi', 'gu']).optional().default('en'),
  history: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().max(2000),
    })
  ).max(10).optional().default([]),
});

router.post('/chat', async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please enter a valid message.',
    });
  }

  try {
    const patientId = req.user.id;

    const patient = await prisma.user.findUnique({
      where: { id: patientId },
      select: {
        language: true,
        prescriptions: {
          select: {
            status: true,
            patientMessage: true,
            warnings: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
        medications: {
          where: {
            OR: [
              { endDate: null },
              { endDate: { gte: new Date() } },
            ],
          },
          select: {
            name: true,
            dose: true,
            frequency: true,
            startDate: true,
            endDate: true,
            prescriptionId: true,
          },
          take: 30,
        },
      },
    });

    if (!patient) {
      return res.status(404).json({ error: 'Patient not found.' });
    }

    const language = patient.language || parsed.data.language;

    const context = {
      prescriptions: patient.prescriptions.map((rx) => ({
        status: rx.status,
        explanation: rx.patientMessage,
        warnings: rx.warnings,
      })),
      medications: patient.medications.map((medicine) => ({
        ...medicine,
        source: medicine.prescriptionId
          ? 'Prescription-linked; check prescription verification status'
          : 'Patient-entered; not independently verified',
      })),
    };

    const reply = await generateAssistantReply({
      message: parsed.data.message,
      language,
      context,
      history: parsed.data.history,
    });

    res.json({ reply, language });
  } catch (error) {
    console.error('Assistant route error:', error.message);
    res.status(503).json({
      error: 'The healthcare assistant is temporarily unavailable. Please try again.',
    });
  }
});

const speakSchema = z.object({
  text: z.string().trim().min(1).max(3000),
  language: z.enum(['en', 'hi', 'gu']),
});

router.post('/speak', async (req, res) => {
  const parsed = speakSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Please provide valid text and language.',
    });
  }

  try {
    const response = await fetch('http://127.0.0.1:8001/synthesize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(parsed.data),
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      console.error('Mithi TTS error:', response.status);
      return res.status(502).json({
        error: 'Speech generation failed. Please try again.',
      });
    }

    const audio = Buffer.from(await response.arrayBuffer());

    res.set({
      'Content-Type': 'audio/wav',
      'Content-Length': audio.length,
      'Cache-Control': 'no-store',
    });

    return res.send(audio);
  } catch (error) {
    console.error('TTS route error:', error.message);

    return res.status(503).json({
      error: 'Speech service is temporarily unavailable.',
    });
  }
});

export default router;
