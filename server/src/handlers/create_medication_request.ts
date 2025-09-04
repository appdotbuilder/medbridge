import { db } from '../db';
import { medicationRequestsTable, medicationListingsTable, usersTable, auditLogsTable } from '../db/schema';
import { type CreateMedicationRequestInput, type MedicationRequest } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function createMedicationRequest(input: CreateMedicationRequestInput): Promise<MedicationRequest> {
  try {
    // Validate that the recipient exists and has 'recipient' role
    const recipients = await db.select()
      .from(usersTable)
      .where(and(
        eq(usersTable.id, input.recipient_id),
        eq(usersTable.role, 'recipient')
      ))
      .execute();

    if (recipients.length === 0) {
      throw new Error('Recipient not found or user is not a recipient');
    }

    // Validate that the listing exists and is available
    const listings = await db.select()
      .from(medicationListingsTable)
      .where(and(
        eq(medicationListingsTable.id, input.listing_id),
        eq(medicationListingsTable.status, 'available')
      ))
      .execute();

    if (listings.length === 0) {
      throw new Error('Medication listing not found or not available');
    }

    // Check if this recipient already has a pending/accepted request for this listing
    const existingRequests = await db.select()
      .from(medicationRequestsTable)
      .where(and(
        eq(medicationRequestsTable.recipient_id, input.recipient_id),
        eq(medicationRequestsTable.listing_id, input.listing_id),
        eq(medicationRequestsTable.status, 'pending')
      ))
      .execute();

    if (existingRequests.length > 0) {
      throw new Error('A request for this medication listing already exists');
    }

    // Create the medication request
    const result = await db.insert(medicationRequestsTable)
      .values({
        recipient_id: input.recipient_id,
        listing_id: input.listing_id,
        message: input.message || null,
        status: 'pending'
      })
      .returning()
      .execute();

    const medicationRequest = result[0];

    // Update the listing status to 'reserved'
    await db.update(medicationListingsTable)
      .set({
        status: 'reserved',
        updated_at: new Date()
      })
      .where(eq(medicationListingsTable.id, input.listing_id))
      .execute();

    // Create audit log entry
    await db.insert(auditLogsTable)
      .values({
        user_id: input.recipient_id,
        action: 'create_medication_request',
        entity_type: 'medication_request',
        entity_id: medicationRequest.id,
        details: {
          listing_id: input.listing_id,
          message: input.message || null
        }
      })
      .execute();

    return medicationRequest;
  } catch (error) {
    console.error('Medication request creation failed:', error);
    throw error;
  }
}