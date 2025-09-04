import { db } from '../db';
import { medicationListingsTable, usersTable } from '../db/schema';
import { type MedicationListing } from '../schema';
import { eq } from 'drizzle-orm';

export async function getMedicationListings(): Promise<MedicationListing[]> {
  try {
    // Join with users table to include donor information
    const results = await db.select()
      .from(medicationListingsTable)
      .leftJoin(usersTable, eq(medicationListingsTable.donor_id, usersTable.id))
      .execute();

    // Transform the joined results back to the expected MedicationListing format
    return results.map(result => {
      const listing = result.medication_listings;
      return {
        ...listing,
        // Convert timestamp fields to Date objects
        expiry_date: new Date(listing.expiry_date),
        verified_at: listing.verified_at ? new Date(listing.verified_at) : null,
        created_at: new Date(listing.created_at),
        updated_at: new Date(listing.updated_at)
      };
    });
  } catch (error) {
    console.error('Failed to get medication listings:', error);
    throw error;
  }
}