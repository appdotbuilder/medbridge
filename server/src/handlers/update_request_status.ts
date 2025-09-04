import { db } from '../db';
import { medicationRequestsTable, medicationListingsTable, auditLogsTable } from '../db/schema';
import { type UpdateRequestStatusInput, type MedicationRequest } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function updateRequestStatus(input: UpdateRequestStatusInput): Promise<MedicationRequest> {
  try {
    // First, get the current request to validate it exists and get context
    const existingRequests = await db.select()
      .from(medicationRequestsTable)
      .innerJoin(medicationListingsTable, eq(medicationRequestsTable.listing_id, medicationListingsTable.id))
      .where(eq(medicationRequestsTable.id, input.request_id))
      .execute();

    if (existingRequests.length === 0) {
      throw new Error('Medication request not found');
    }

    const existingRequest = existingRequests[0].medication_requests;
    const listing = existingRequests[0].medication_listings;

    // Validate status transitions
    const validTransitions: Record<string, string[]> = {
      'pending': ['accepted', 'rejected'],
      'accepted': ['completed'],
      'rejected': [],
      'completed': []
    };

    const allowedTransitions = validTransitions[existingRequest.status] || [];
    if (!allowedTransitions.includes(input.status)) {
      throw new Error(`Invalid status transition from ${existingRequest.status} to ${input.status}`);
    }

    // Update the medication request
    const updatedRequests = await db.update(medicationRequestsTable)
      .set({
        status: input.status,
        pickup_location: input.pickup_location || existingRequest.pickup_location,
        pickup_time: input.pickup_time || existingRequest.pickup_time,
        updated_at: new Date()
      })
      .where(eq(medicationRequestsTable.id, input.request_id))
      .returning()
      .execute();

    const updatedRequest = updatedRequests[0];

    // Update listing status based on request status changes
    if (input.status === 'accepted') {
      await db.update(medicationListingsTable)
        .set({
          status: 'reserved',
          updated_at: new Date()
        })
        .where(eq(medicationListingsTable.id, existingRequest.listing_id))
        .execute();
    } else if (input.status === 'completed') {
      await db.update(medicationListingsTable)
        .set({
          status: 'transferred',
          updated_at: new Date()
        })
        .where(eq(medicationListingsTable.id, existingRequest.listing_id))
        .execute();
    } else if (input.status === 'rejected') {
      // Check if there are other pending/accepted requests for this listing
      const otherActiveRequests = await db.select()
        .from(medicationRequestsTable)
        .where(
          and(
            eq(medicationRequestsTable.listing_id, existingRequest.listing_id),
            eq(medicationRequestsTable.status, 'accepted')
          )
        )
        .execute();

      // Only set back to available if no other accepted requests exist
      if (otherActiveRequests.length === 0) {
        await db.update(medicationListingsTable)
          .set({
            status: 'available',
            updated_at: new Date()
          })
          .where(eq(medicationListingsTable.id, existingRequest.listing_id))
          .execute();
      }
    }

    // Create audit log entry
    await db.insert(auditLogsTable)
      .values({
        user_id: null, // Could be enhanced to track which user made the change
        action: 'update_request_status',
        entity_type: 'medication_request',
        entity_id: input.request_id,
        details: {
          previous_status: existingRequest.status,
          new_status: input.status,
          pickup_location: input.pickup_location,
          pickup_time: input.pickup_time?.toISOString(),
          listing_id: existingRequest.listing_id
        }
      })
      .execute();

    return updatedRequest;
  } catch (error) {
    console.error('Update request status failed:', error);
    throw error;
  }
}