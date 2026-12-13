import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;

await prisma.user.upsert({
  where: { email },
  update: {},
  create: {
    name: 'Super Admin',
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role: 'ADMIN',
    status: 'APPROVED',
  },
});

console.log(`Admin ready: ${email}`);
await prisma.$disconnect();
