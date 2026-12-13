-- AlterTable
ALTER TABLE "Prescription" ADD COLUMN     "patientMessage" TEXT,
ADD COLUMN     "warnings" JSONB;
