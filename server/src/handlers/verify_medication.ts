import { db } from '../db';
import { medicationListingsTable, usersTable, auditLogsTable } from '../db/schema';
import { type VerifyMedicationInput, type MedicationListing } from '../schema';
import { eq, and } from 'drizzle-orm';

export const verifyMedication = async (input: VerifyMedicationInput): Promise<MedicationListing> => {
  try {
    // Validate that the verifier is a pharmacist
    const pharmacist = await db.select()
      .from(usersTable)
      .where(and(
        eq(usersTable.id, input.pharmacist_id),
        eq(usersTable.role, 'pharmacist')
      ))
      .execute();

    if (pharmacist.length === 0) {
      throw new Error('Verifier must be a pharmacist');
    }

    // Check if the listing exists and is pending verification
    const existingListing = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.id, input.listing_id))
      .execute();

    if (existingListing.length === 0) {
      throw new Error('Medication listing not found');
    }

    if (existingListing[0].status !== 'pending_verification') {
      throw new Error('Listing is not pending verification');
    }

    // Update the listing with verification details
    const updatedListing = await db.update(medicationListingsTable)
      .set({
        status: input.approved ? 'available' : 'rejected',
        verification_notes: input.notes || null,
        verified_by: input.pharmacist_id,
        verified_at: new Date(),
        updated_at: new Date()
      })
      .where(eq(medicationListingsTable.id, input.listing_id))
      .returning()
      .execute();

    // Create audit log entry
    await db.insert(auditLogsTable)
      .values({
        user_id: input.pharmacist_id,
        action: 'verify_medication',
        entity_type: 'medication_listing',
        entity_id: input.listing_id,
        details: {
          approved: input.approved,
          notes: input.notes,
          previous_status: existingListing[0].status
        }
      })
      .execute();

    return updatedListing[0];
  } catch (error) {
    console.error('Medication verification failed:', error);
    throw error;
  }
};