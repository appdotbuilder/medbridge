import { db } from '../db';
import { medicationListingsTable, usersTable } from '../db/schema';
import { type CreateMedicationListingInput, type MedicationListing } from '../schema';
import { eq } from 'drizzle-orm';

export const createMedicationListing = async (input: CreateMedicationListingInput): Promise<MedicationListing> => {
  try {
    // Validate that the donor exists and has the 'donor' role
    const donor = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.donor_id))
      .execute();

    if (donor.length === 0) {
      throw new Error('Donor not found');
    }

    if (donor[0].role !== 'donor') {
      throw new Error('User must have donor role to create listings');
    }

    // Insert medication listing
    const result = await db.insert(medicationListingsTable)
      .values({
        donor_id: input.donor_id,
        medication_name: input.medication_name,
        ndc_code: input.ndc_code,
        quantity: input.quantity,
        condition: input.condition,
        expiry_date: input.expiry_date,
        description: input.description || null,
        photo_urls: input.photo_urls,
        status: 'pending_verification' // Always set to pending_verification initially
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Medication listing creation failed:', error);
    throw error;
  }
};