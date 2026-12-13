// DEV ONLY: demo worker, two patients (one assigned, one not) and a flagged prescription.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const hash = (p) => bcrypt.hash(p, 10);
const uploads = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads');
fs.mkdirSync(uploads, { recursive: true });

const worker = await prisma.user.upsert({
  where: { email: 'worker@swasthyavani.com' },
  update: { workPhone: '+919800000001', availability: 'Mon to Sat, 9 am to 6 pm' },
  create: {
    name: 'Meera Shah', email: 'worker@swasthyavani.com', passwordHash: await hash('Worker@123'),
    role: 'HEALTHCARE_WORKER', status: 'APPROVED', workPhone: '+919800000001', availability: 'Mon to Sat, 9 am to 6 pm',
  },
});

const ramesh = await prisma.user.upsert({
  where: { email: 'patient@swasthyavani.com' },
  update: { assignedHcwId: worker.id },
  create: {
    name: 'Ramesh Patel', email: 'patient@swasthyavani.com', phone: '+919800000002', passwordHash: await hash('Patient@123'),
    role: 'PATIENT', status: 'APPROVED', region: 'Ahmedabad', language: 'gu', assignedHcwId: worker.id,
  },
});

// Not assigned yet, so you can try the admin assignment screen
await prisma.user.upsert({
  where: { email: 'asha@swasthyavani.com' }, update: {},
  create: {
    name: 'Asha Desai', email: 'asha@swasthyavani.com', phone: '+919800000003', passwordHash: await hash('Patient@123'),
    role: 'PATIENT', status: 'APPROVED', region: 'Ahmedabad', language: 'hi',
  },
});

// A sample "photo" of a prescription (an SVG file, so no external image is needed)
fs.writeFileSync(path.join(uploads, 'demo-prescription.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="500" viewBox="0 0 700 500">
<rect width="700" height="500" fill="#fdfbf4"/><text x="40" y="60" font-family="Georgia" font-size="26" fill="#0f3d3e">Dr. A. Mehta, MBBS</text>
<line x1="40" y1="80" x2="660" y2="80" stroke="#0f3d3e"/><text x="40" y="150" font-family="monospace" font-size="24" fill="#222">Tab Metformn 500mg BD after food x 30d</text>
<text x="40" y="210" font-family="monospace" font-size="24" fill="#222">Tab Amlodipin 5 mg OD</text></svg>`);

if ((await prisma.prescription.count({ where: { patientId: ramesh.id } })) === 0) {
  await prisma.prescription.create({
    data: {
      patientId: ramesh.id,
      imageUrl: 'demo-prescription.svg',
      ocrText: 'Tab Metformn 500mg BD after food x 30d\nTab Amlodipin 5 mg OD',
      extracted: [
        { name: 'Metformn', dose: '500 mg', frequency: 'Twice a day', days: 30, uncertain: true },
        { name: 'Amlodipin', dose: '5 mg', frequency: 'Once a day', days: 30, uncertain: true },
      ],
      confidence: 0.5,
      status: 'FLAGGED',
      assignedHcwId: worker.id,
    },
  });
}

console.log('Demo ready:\n  worker@swasthyavani.com  / Worker@123\n  patient@swasthyavani.com / Patient@123 (assigned)\n  asha@swasthyavani.com    / Patient@123 (not assigned)');
await prisma.$disconnect();
