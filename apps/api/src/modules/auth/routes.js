import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { signToken, requireAuth } from '../../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(8),
  region: z.string().optional(),
  language: z.enum(['en', 'hi', 'gu']).default('en'),
});

// Patient self-registration -> status PENDING until admin approves
router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { password, ...data } = parsed.data;
  const exists = await prisma.user.findUnique({ where: { email: data.email } });
  if (exists) return res.status(409).json({ error: 'Email already registered' });

  await prisma.user.create({
    data: {
      ...data,
      passwordHash: await bcrypt.hash(password, 10),
      role: 'PATIENT',
      status: 'PENDING',
    },
  });
  res.status(201).json({ message: 'Registered. Waiting for admin approval.' });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    return res.status(401).json({ error: 'Invalid email or password' });

  if (user.status !== 'APPROVED')
    return res.status(403).json({ error: `Account is ${user.status.toLowerCase()}` });

  res.json({
    token: signToken(user),
    mustChangePassword: user.mustChangePassword,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

// Used by healthcare workers on first login (temporary password)
router.post('/change-password', requireAuth, async (req, res) => {
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 8)
    return res.status(400).json({ error: 'Password must be at least 8 characters' });

  await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 10), mustChangePassword: false },
  });
  res.json({ message: 'Password updated' });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, name: true, email: true, phone: true, role: true, status: true, region: true, language: true, mustChangePassword: true },
  });
  res.json(user);
});

export default router;
