import { serial, text, pgTable, timestamp, boolean, integer, real, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const userRoleEnum = pgEnum('user_role', ['donor', 'recipient', 'pharmacist']);
export const listingStatusEnum = pgEnum('listing_status', ['pending_verification', 'available', 'reserved', 'transferred', 'rejected']);
export const medicationConditionEnum = pgEnum('medication_condition', ['excellent', 'good', 'fair']);
export const requestStatusEnum = pgEnum('request_status', ['pending', 'accepted', 'rejected', 'completed']);
export const messageTypeEnum = pgEnum('message_type', ['text', 'system']);
export const reportStatusEnum = pgEnum('report_status', ['pending', 'resolved', 'dismissed']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  first_name: text('first_name').notNull(),
  last_name: text('last_name').notNull(),
  phone: text('phone').notNull(),
  role: userRoleEnum('role').notNull(),
  is_verified: boolean('is_verified').notNull().default(false),
  street_address: text('street_address').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  zip_code: text('zip_code').notNull(),
  latitude: real('latitude'), // Nullable by default
  longitude: real('longitude'), // Nullable by default
  license_number: text('license_number'), // For pharmacists, nullable
  medical_needs: text('medical_needs'), // For recipients, nullable
  insurance_status: text('insurance_status'), // For recipients, nullable
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Medication listings table
export const medicationListingsTable = pgTable('medication_listings', {
  id: serial('id').primaryKey(),
  donor_id: integer('donor_id').notNull().references(() => usersTable.id),
  medication_name: text('medication_name').notNull(),
  ndc_code: text('ndc_code').notNull(),
  quantity: integer('quantity').notNull(),
  condition: medicationConditionEnum('condition').notNull(),
  expiry_date: timestamp('expiry_date').notNull(),
  description: text('description'), // Nullable
  photo_urls: jsonb('photo_urls').notNull().$type<string[]>(),
  status: listingStatusEnum('status').notNull().default('pending_verification'),
  verification_notes: text('verification_notes'), // Nullable
  verified_by: integer('verified_by').references(() => usersTable.id), // Pharmacist ID, nullable
  verified_at: timestamp('verified_at'), // Nullable
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Medication requests table
export const medicationRequestsTable = pgTable('medication_requests', {
  id: serial('id').primaryKey(),
  recipient_id: integer('recipient_id').notNull().references(() => usersTable.id),
  listing_id: integer('listing_id').notNull().references(() => medicationListingsTable.id),
  status: requestStatusEnum('status').notNull().default('pending'),
  message: text('message'), // Nullable
  pickup_location: text('pickup_location'), // Nullable
  pickup_time: timestamp('pickup_time'), // Nullable
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Messages table
export const messagesTable = pgTable('messages', {
  id: serial('id').primaryKey(),
  request_id: integer('request_id').notNull().references(() => medicationRequestsTable.id),
  sender_id: integer('sender_id').notNull().references(() => usersTable.id),
  receiver_id: integer('receiver_id').notNull().references(() => usersTable.id),
  type: messageTypeEnum('type').notNull().default('text'),
  content: text('content').notNull(),
  read_at: timestamp('read_at'), // Nullable
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Audit logs table
export const auditLogsTable = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => usersTable.id), // Nullable
  action: text('action').notNull(),
  entity_type: text('entity_type').notNull(),
  entity_id: integer('entity_id').notNull(),
  details: jsonb('details').notNull().$type<Record<string, any>>(),
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Reports table
export const reportsTable = pgTable('reports', {
  id: serial('id').primaryKey(),
  reporter_id: integer('reporter_id').notNull().references(() => usersTable.id),
  reported_user_id: integer('reported_user_id').references(() => usersTable.id), // Nullable
  listing_id: integer('listing_id').references(() => medicationListingsTable.id), // Nullable
  reason: text('reason').notNull(),
  description: text('description').notNull(),
  status: reportStatusEnum('status').notNull().default('pending'),
  resolved_by: integer('resolved_by').references(() => usersTable.id), // Nullable
  resolved_at: timestamp('resolved_at'), // Nullable
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  donatedListings: many(medicationListingsTable, { relationName: 'donor' }),
  verifiedListings: many(medicationListingsTable, { relationName: 'verifier' }),
  medicationRequests: many(medicationRequestsTable),
  sentMessages: many(messagesTable, { relationName: 'sender' }),
  receivedMessages: many(messagesTable, { relationName: 'receiver' }),
  reportsMade: many(reportsTable, { relationName: 'reporter' }),
  reportsReceived: many(reportsTable, { relationName: 'reported' }),
  resolvedReports: many(reportsTable, { relationName: 'resolver' }),
  auditLogs: many(auditLogsTable),
}));

export const medicationListingsRelations = relations(medicationListingsTable, ({ one, many }) => ({
  donor: one(usersTable, {
    fields: [medicationListingsTable.donor_id],
    references: [usersTable.id],
    relationName: 'donor',
  }),
  verifier: one(usersTable, {
    fields: [medicationListingsTable.verified_by],
    references: [usersTable.id],
    relationName: 'verifier',
  }),
  medicationRequests: many(medicationRequestsTable),
  reports: many(reportsTable),
}));

export const medicationRequestsRelations = relations(medicationRequestsTable, ({ one, many }) => ({
  recipient: one(usersTable, {
    fields: [medicationRequestsTable.recipient_id],
    references: [usersTable.id],
  }),
  listing: one(medicationListingsTable, {
    fields: [medicationRequestsTable.listing_id],
    references: [medicationListingsTable.id],
  }),
  messages: many(messagesTable),
}));

export const messagesRelations = relations(messagesTable, ({ one }) => ({
  request: one(medicationRequestsTable, {
    fields: [messagesTable.request_id],
    references: [medicationRequestsTable.id],
  }),
  sender: one(usersTable, {
    fields: [messagesTable.sender_id],
    references: [usersTable.id],
    relationName: 'sender',
  }),
  receiver: one(usersTable, {
    fields: [messagesTable.receiver_id],
    references: [usersTable.id],
    relationName: 'receiver',
  }),
}));

export const auditLogsRelations = relations(auditLogsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [auditLogsTable.user_id],
    references: [usersTable.id],
  }),
}));

export const reportsRelations = relations(reportsTable, ({ one }) => ({
  reporter: one(usersTable, {
    fields: [reportsTable.reporter_id],
    references: [usersTable.id],
    relationName: 'reporter',
  }),
  reportedUser: one(usersTable, {
    fields: [reportsTable.reported_user_id],
    references: [usersTable.id],
    relationName: 'reported',
  }),
  listing: one(medicationListingsTable, {
    fields: [reportsTable.listing_id],
    references: [medicationListingsTable.id],
  }),
  resolver: one(usersTable, {
    fields: [reportsTable.resolved_by],
    references: [usersTable.id],
    relationName: 'resolver',
  }),
}));

// TypeScript types for the table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;

export type MedicationListing = typeof medicationListingsTable.$inferSelect;
export type NewMedicationListing = typeof medicationListingsTable.$inferInsert;

export type MedicationRequest = typeof medicationRequestsTable.$inferSelect;
export type NewMedicationRequest = typeof medicationRequestsTable.$inferInsert;

export type Message = typeof messagesTable.$inferSelect;
export type NewMessage = typeof messagesTable.$inferInsert;

export type AuditLog = typeof auditLogsTable.$inferSelect;
export type NewAuditLog = typeof auditLogsTable.$inferInsert;

export type Report = typeof reportsTable.$inferSelect;
export type NewReport = typeof reportsTable.$inferInsert;

// Export all tables for proper query building
export const tables = {
  users: usersTable,
  medicationListings: medicationListingsTable,
  medicationRequests: medicationRequestsTable,
  messages: messagesTable,
  auditLogs: auditLogsTable,
  reports: reportsTable,
};