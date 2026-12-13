import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRoutes from './modules/auth/routes.js';
import adminRoutes from './modules/admin/routes.js';
import medicationRoutes from './modules/medications/routes.js';
import workerRoutes from './modules/worker/routes.js';
import patientRoutes from './modules/patient/routes.js';
import prescriptionRoutes from './modules/prescriptions/routes.js';
import assistantRoutes from './modules/assistant/routes.js';
const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ app: 'Swasthyavani API', ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/medications', medicationRoutes);
app.use('/api/worker', workerRoutes);
app.use('/api/patient', patientRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/assistant', assistantRoutes);

// Catch async errors so the server never crashes silently
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Swasthyavani API running on http://localhost:${port}`));
