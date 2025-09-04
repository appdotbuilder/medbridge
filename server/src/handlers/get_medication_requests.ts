import { db } from '../db';
import { medicationRequestsTable, medicationListingsTable, usersTable } from '../db/schema';
import { type MedicationRequest } from '../schema';
import { eq, or } from 'drizzle-orm';

export const getMedicationRequests = async (userId: number): Promise<MedicationRequest[]> => {
  try {
    // Query to get requests where the user is either:
    // 1. The recipient (their own requests)
    // 2. The donor (requests for their listings)
    const results = await db.select({
      requests: medicationRequestsTable
    })
      .from(medicationRequestsTable)
      .innerJoin(
        medicationListingsTable,
        eq(medicationRequestsTable.listing_id, medicationListingsTable.id)
      )
      .where(
        or(
          eq(medicationRequestsTable.recipient_id, userId), // User's own requests
          eq(medicationListingsTable.donor_id, userId)      // Requests for user's listings
        )
      )
      .execute();

    return results.map(result => result.requests);
  } catch (error) {
    console.error('Failed to fetch medication requests:', error);
    throw error;
  }
};