import { desc, eq } from 'drizzle-orm';
import { sqlDb } from './index.ts';
import {
  consultations,
  prescriptions,
  symptomIntakes,
  users,
} from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const result = await sqlDb
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || email.split('@')[0],
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Failed to upsert user record:', error);
    throw new Error('Unable to synchronize account profile.', { cause: error });
  }
}

export async function listClinicalRecords() {
  try {
    const [intakeRows, consultationRows, prescriptionRows] = await Promise.all([
      sqlDb
        .select()
        .from(symptomIntakes)
        .orderBy(desc(symptomIntakes.createdAt))
        .limit(50),
      sqlDb
        .select()
        .from(consultations)
        .orderBy(desc(consultations.createdAt))
        .limit(50),
      sqlDb
        .select()
        .from(prescriptions)
        .orderBy(desc(prescriptions.createdAt))
        .limit(50),
    ]);

    return {
      intakes: intakeRows,
      consultations: consultationRows,
      prescriptions: prescriptionRows,
    };
  } catch (error) {
    console.error('Failed to query clinical records:', error);
    throw new Error('Unable to retrieve clinical records.', { cause: error });
  }
}

export async function insertSymptomIntake(payload: {
  id: string;
  patientUid: string;
  patientName: string;
  patientAddress: string;
  category: string;
  temperature: number;
  onsetDate: string;
  visibleSigns: string[];
  exposureDays: number;
  testAttachmentName?: string;
  clinicalNotes: string;
  ipfsHash: string;
  severity: string;
  status: string;
}) {
  try {
    const result = await sqlDb
      .insert(symptomIntakes)
      .values({
        id: payload.id,
        patientUid: payload.patientUid,
        patientName: payload.patientName,
        patientAddress: payload.patientAddress,
        category: payload.category,
        temperature: payload.temperature,
        onsetDate: payload.onsetDate,
        visibleSigns: JSON.stringify(payload.visibleSigns || []),
        exposureDays: payload.exposureDays,
        testAttachmentName: payload.testAttachmentName || null,
        clinicalNotes: payload.clinicalNotes,
        ipfsHash: payload.ipfsHash,
        severity: payload.severity,
        status: payload.status,
      })
      .onConflictDoNothing()
      .returning();

    return result[0] || null;
  } catch (error) {
    console.error('Failed to insert symptom intake:', error);
    throw new Error('Unable to store symptom intake record.', { cause: error });
  }
}

export async function insertConsultationWithPrescription(payload: {
  consultation: {
    id: string;
    intakeId?: string;
    patientUid: string;
    patientAddress: string;
    doctorUid: string;
    doctorName: string;
    pathogenRef: string;
    icd11Code: string;
    isCommunicable: boolean;
    quarantineEnforced: boolean;
    quarantineReleaseTs: number;
    clinicalNotes: string;
    ipfsClinicalHash: string;
    txHash: string;
    blockNumber: number;
  };
  prescription?: {
    id: string;
    patientName: string;
    doctorName: string;
    medicationName: string;
    dosageSchedule: string;
  };
}) {
  try {
    const { consultation, prescription } = payload;

    // Update parent intake status if present in relational store
    if (consultation.intakeId) {
      await sqlDb
        .update(symptomIntakes)
        .set({ status: 'Diagnosed' })
        .where(eq(symptomIntakes.id, consultation.intakeId));
    }

    const existingIntake = consultation.intakeId
      ? await sqlDb
          .select({ id: symptomIntakes.id })
          .from(symptomIntakes)
          .where(eq(symptomIntakes.id, consultation.intakeId))
          .limit(1)
      : [];

    const validIntakeFk = existingIntake.length > 0 ? consultation.intakeId : null;

    const insertedConsult = await sqlDb
      .insert(consultations)
      .values({
        id: consultation.id,
        intakeId: validIntakeFk,
        patientUid: consultation.patientUid,
        patientAddress: consultation.patientAddress,
        doctorUid: consultation.doctorUid,
        doctorName: consultation.doctorName,
        pathogenRef: consultation.pathogenRef,
        icd11Code: consultation.icd11Code,
        isCommunicable: consultation.isCommunicable,
        quarantineEnforced: consultation.quarantineEnforced,
        quarantineReleaseTs: consultation.quarantineReleaseTs,
        clinicalNotes: consultation.clinicalNotes,
        ipfsClinicalHash: consultation.ipfsClinicalHash,
        txHash: consultation.txHash,
        blockNumber: consultation.blockNumber,
      })
      .onConflictDoNothing()
      .returning();

    if (prescription && prescription.medicationName.trim()) {
      await sqlDb
        .insert(prescriptions)
        .values({
          id: prescription.id,
          consultationId: consultation.id,
          patientName: prescription.patientName,
          doctorName: prescription.doctorName,
          medicationName: prescription.medicationName,
          dosageSchedule: prescription.dosageSchedule,
          status: 'Active',
        })
        .onConflictDoNothing();
    }

    return insertedConsult[0] || null;
  } catch (error) {
    console.error('Failed to persist consultation record:', error);
    throw new Error('Unable to record clinical diagnosis.', { cause: error });
  }
}

export async function markPrescriptionDispensed(prescriptionId: string) {
  try {
    const updated = await sqlDb
      .update(prescriptions)
      .set({ status: 'Dispensed' })
      .where(eq(prescriptions.id, prescriptionId))
      .returning();
    return updated[0] || null;
  } catch (error) {
    console.error('Failed to update prescription status:', error);
    throw new Error('Unable to update prescription status.', { cause: error });
  }
}
