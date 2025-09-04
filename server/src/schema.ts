import { z } from 'zod';

// User role enum
export const userRoleSchema = z.enum(['donor', 'recipient', 'pharmacist']);
export type UserRole = z.infer<typeof userRoleSchema>;

// Listing status enum
export const listingStatusSchema = z.enum(['pending_verification', 'available', 'reserved', 'transferred', 'rejected']);
export type ListingStatus = z.infer<typeof listingStatusSchema>;

// Medication condition enum
export const medicationConditionSchema = z.enum(['excellent', 'good', 'fair']);
export type MedicationCondition = z.infer<typeof medicationConditionSchema>;

// Request status enum
export const requestStatusSchema = z.enum(['pending', 'accepted', 'rejected', 'completed']);
export type RequestStatus = z.infer<typeof requestStatusSchema>;

// Message type enum
export const messageTypeSchema = z.enum(['text', 'system']);
export type MessageType = z.infer<typeof messageTypeSchema>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  first_name: z.string(),
  last_name: z.string(),
  phone: z.string(),
  role: userRoleSchema,
  is_verified: z.boolean(),
  street_address: z.string(),
  city: z.string(),
  state: z.string(),
  zip_code: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  license_number: z.string().nullable(), // For pharmacists
  medical_needs: z.string().nullable(), // For recipients
  insurance_status: z.string().nullable(), // For recipients
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Medication listing schema
export const medicationListingSchema = z.object({
  id: z.number(),
  donor_id: z.number(),
  medication_name: z.string(),
  ndc_code: z.string(),
  quantity: z.number().int(),
  condition: medicationConditionSchema,
  expiry_date: z.coerce.date(),
  description: z.string().nullable(),
  photo_urls: z.array(z.string()),
  status: listingStatusSchema,
  verification_notes: z.string().nullable(),
  verified_by: z.number().nullable(), // Pharmacist ID
  verified_at: z.coerce.date().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type MedicationListing = z.infer<typeof medicationListingSchema>;

// Medication request schema
export const medicationRequestSchema = z.object({
  id: z.number(),
  recipient_id: z.number(),
  listing_id: z.number(),
  status: requestStatusSchema,
  message: z.string().nullable(),
  pickup_location: z.string().nullable(),
  pickup_time: z.coerce.date().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type MedicationRequest = z.infer<typeof medicationRequestSchema>;

// Message schema
export const messageSchema = z.object({
  id: z.number(),
  request_id: z.number(),
  sender_id: z.number(),
  receiver_id: z.number(),
  type: messageTypeSchema,
  content: z.string(),
  read_at: z.coerce.date().nullable(),
  created_at: z.coerce.date()
});

export type Message = z.infer<typeof messageSchema>;

// Audit log schema
export const auditLogSchema = z.object({
  id: z.number(),
  user_id: z.number().nullable(),
  action: z.string(),
  entity_type: z.string(),
  entity_id: z.number(),
  details: z.record(z.any()),
  created_at: z.coerce.date()
});

export type AuditLog = z.infer<typeof auditLogSchema>;

// Report schema
export const reportSchema = z.object({
  id: z.number(),
  reporter_id: z.number(),
  reported_user_id: z.number().nullable(),
  listing_id: z.number().nullable(),
  reason: z.string(),
  description: z.string(),
  status: z.enum(['pending', 'resolved', 'dismissed']),
  resolved_by: z.number().nullable(),
  resolved_at: z.coerce.date().nullable(),
  created_at: z.coerce.date()
});

export type Report = z.infer<typeof reportSchema>;

// Input schemas

// User registration input
export const createUserInputSchema = z.object({
  email: z.string().email(),
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  phone: z.string().min(10),
  role: userRoleSchema,
  street_address: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(2).max(2),
  zip_code: z.string().min(5),
  license_number: z.string().nullable().optional(), // For pharmacists
  medical_needs: z.string().nullable().optional(), // For recipients
  insurance_status: z.string().nullable().optional() // For recipients
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

// Medication listing input
export const createMedicationListingInputSchema = z.object({
  donor_id: z.number(),
  medication_name: z.string().min(1),
  ndc_code: z.string().min(1),
  quantity: z.number().int().positive(),
  condition: medicationConditionSchema,
  expiry_date: z.coerce.date(),
  description: z.string().nullable().optional(),
  photo_urls: z.array(z.string())
});

export type CreateMedicationListingInput = z.infer<typeof createMedicationListingInputSchema>;

// Medication request input
export const createMedicationRequestInputSchema = z.object({
  recipient_id: z.number(),
  listing_id: z.number(),
  message: z.string().nullable().optional()
});

export type CreateMedicationRequestInput = z.infer<typeof createMedicationRequestInputSchema>;

// Message input
export const createMessageInputSchema = z.object({
  request_id: z.number(),
  sender_id: z.number(),
  receiver_id: z.number(),
  type: messageTypeSchema.default('text'),
  content: z.string().min(1)
});

export type CreateMessageInput = z.infer<typeof createMessageInputSchema>;

// Verification input
export const verifyMedicationInputSchema = z.object({
  listing_id: z.number(),
  pharmacist_id: z.number(),
  approved: z.boolean(),
  notes: z.string().nullable().optional()
});

export type VerifyMedicationInput = z.infer<typeof verifyMedicationInputSchema>;

// Update request status input
export const updateRequestStatusInputSchema = z.object({
  request_id: z.number(),
  status: requestStatusSchema,
  pickup_location: z.string().nullable().optional(),
  pickup_time: z.coerce.date().nullable().optional()
});

export type UpdateRequestStatusInput = z.infer<typeof updateRequestStatusInputSchema>;

// Search medications input
export const searchMedicationsInputSchema = z.object({
  user_latitude: z.number(),
  user_longitude: z.number(),
  radius_miles: z.number().default(25),
  medication_name: z.string().optional(),
  status: listingStatusSchema.optional()
});

export type SearchMedicationsInput = z.infer<typeof searchMedicationsInputSchema>;

// Report input
export const createReportInputSchema = z.object({
  reporter_id: z.number(),
  reported_user_id: z.number().nullable().optional(),
  listing_id: z.number().nullable().optional(),
  reason: z.string().min(1),
  description: z.string().min(1)
});

export type CreateReportInput = z.infer<typeof createReportInputSchema>;