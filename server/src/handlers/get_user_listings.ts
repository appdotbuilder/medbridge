import { db } from '../db';
import { medicationListingsTable } from '../db/schema';
import { type MedicationListing } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getUserListings(userId: number): Promise<MedicationListing[]> {
  try {
    // Fetch all medication listings for the specified donor
    const results = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.donor_id, userId))
      .orderBy(desc(medicationListingsTable.created_at))
      .execute();

    // Return the results (no numeric conversions needed as all fields are already in correct types)
    return results;
  } catch (error) {
    console.error('Failed to fetch user listings:', error);
    throw error;
  }
}