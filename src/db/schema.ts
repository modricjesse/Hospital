import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Clinical User'),
  role: text('role').notNull().default('Patient'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const symptomIntakes = pgTable('symptom_intakes', {
  id: text('id').primaryKey(),
  patientUid: text('patient_uid').notNull(),
  patientName: text('patient_name').notNull(),
  patientAddress: text('patient_address').notNull(),
  category: text('category').notNull(),
  temperature: real('temperature').notNull(),
  onsetDate: text('onset_date').notNull(),
  visibleSigns: text('visible_signs').notNull(),
  exposureDays: integer('exposure_days').notNull(),
  testAttachmentName: text('test_attachment_name'),
  clinicalNotes: text('clinical_notes').notNull(),
  ipfsHash: text('ipfs_hash').notNull(),
  severity: text('severity').notNull(),
  status: text('status').notNull().default('Pending_Triage'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const consultations = pgTable('consultations', {
  id: text('id').primaryKey(),
  intakeId: text('intake_id').references(() => symptomIntakes.id),
  patientUid: text('patient_uid').notNull(),
  patientAddress: text('patient_address').notNull(),
  doctorUid: text('doctor_uid').notNull(),
  doctorName: text('doctor_name').notNull(),
  pathogenRef: text('pathogen_ref').notNull(),
  icd11Code: text('icd11_code').notNull(),
  isCommunicable: boolean('is_communicable').notNull().default(true),
  quarantineEnforced: boolean('quarantine_enforced').notNull().default(false),
  quarantineReleaseTs: integer('quarantine_release_ts').notNull().default(0),
  clinicalNotes: text('clinical_notes').notNull(),
  ipfsClinicalHash: text('ipfs_clinical_hash').notNull(),
  txHash: text('tx_hash').notNull(),
  blockNumber: integer('block_number').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const prescriptions = pgTable('prescriptions', {
  id: text('id').primaryKey(),
  consultationId: text('consultation_id').references(() => consultations.id),
  patientName: text('patient_name').notNull(),
  doctorName: text('doctor_name').notNull(),
  medicationName: text('medication_name').notNull(),
  dosageSchedule: text('dosage_schedule').notNull(),
  status: text('status').notNull().default('Active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  intakes: many(symptomIntakes),
}));

export const intakesRelations = relations(symptomIntakes, ({ many }) => ({
  consultations: many(consultations),
}));

export const consultationsRelations = relations(consultations, ({ one, many }) => ({
  intake: one(symptomIntakes, {
    fields: [consultations.intakeId],
    references: [symptomIntakes.id],
  }),
  prescriptions: many(prescriptions),
}));

export const prescriptionsRelations = relations(prescriptions, ({ one }) => ({
  consultation: one(consultations, {
    fields: [prescriptions.consultationId],
    references: [consultations.id],
  }),
}));
