import { db } from '../db';
import { medicationListingsTable, usersTable } from '../db/schema';
import { type MedicationListing } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getPendingVerifications(): Promise<MedicationListing[]> {
  try {
    // Query medication listings with pending_verification status
    // Join with users table to get donor information
    const results = await db
      .select({
        id: medicationListingsTable.id,
        donor_id: medicationListingsTable.donor_id,
        medication_name: medicationListingsTable.medication_name,
        ndc_code: medicationListingsTable.ndc_code,
        quantity: medicationListingsTable.quantity,
        condition: medicationListingsTable.condition,
        expiry_date: medicationListingsTable.expiry_date,
        description: medicationListingsTable.description,
        photo_urls: medicationListingsTable.photo_urls,
        status: medicationListingsTable.status,
        verification_notes: medicationListingsTable.verification_notes,
        verified_by: medicationListingsTable.verified_by,
        verified_at: medicationListingsTable.verified_at,
        created_at: medicationListingsTable.created_at,
        updated_at: medicationListingsTable.updated_at,
      })
      .from(medicationListingsTable)
      .innerJoin(usersTable, eq(medicationListingsTable.donor_id, usersTable.id))
      .where(eq(medicationListingsTable.status, 'pending_verification'))
      .orderBy(desc(medicationListingsTable.created_at))
      .execute();

    // Return the medication listings (donor info is included via join but not needed in return type)
    return results;
  } catch (error) {
    console.error('Failed to fetch pending verifications:', error);
    throw error;
  }
}