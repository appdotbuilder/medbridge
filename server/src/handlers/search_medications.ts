import { db } from '../db';
import { medicationListingsTable, usersTable } from '../db/schema';
import { type SearchMedicationsInput, type MedicationListing } from '../schema';
import { eq, and, ilike, sql, SQL } from 'drizzle-orm';

export const searchMedications = async (input: SearchMedicationsInput): Promise<MedicationListing[]> => {
  try {
    // Build conditions array
    const conditions: SQL<unknown>[] = [];

    // Always filter for available status only (unless different status specified)
    if (input.status) {
      conditions.push(eq(medicationListingsTable.status, input.status));
    } else {
      conditions.push(eq(medicationListingsTable.status, 'available'));
    }

    // Ensure donor has valid coordinates
    conditions.push(sql`${usersTable.latitude} IS NOT NULL`);
    conditions.push(sql`${usersTable.longitude} IS NOT NULL`);

    // Add medication name filter if provided
    if (input.medication_name) {
      conditions.push(ilike(medicationListingsTable.medication_name, `%${input.medication_name}%`));
    }

    // Add distance filter using the Haversine formula
    conditions.push(
      sql`(
        3959 * acos(
          cos(radians(${input.user_latitude})) * 
          cos(radians(${usersTable.latitude})) * 
          cos(radians(${usersTable.longitude}) - radians(${input.user_longitude})) + 
          sin(radians(${input.user_latitude})) * 
          sin(radians(${usersTable.latitude}))
        )
      ) <= ${input.radius_miles}`
    );

    // Build and execute query
    const query = db.select({
      // Select all medication listing fields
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
      // Calculate distance for ordering
      distance: sql<number>`
        3959 * acos(
          cos(radians(${input.user_latitude})) * 
          cos(radians(${usersTable.latitude})) * 
          cos(radians(${usersTable.longitude}) - radians(${input.user_longitude})) + 
          sin(radians(${input.user_latitude})) * 
          sin(radians(${usersTable.latitude}))
        )
      `.as('distance')
    })
    .from(medicationListingsTable)
    .innerJoin(usersTable, eq(medicationListingsTable.donor_id, usersTable.id))
    .where(and(...conditions))
    .orderBy(sql`distance ASC`);

    const results = await query.execute();

    // Convert the results to match MedicationListing type (remove distance field)
    return results.map(result => ({
      id: result.id,
      donor_id: result.donor_id,
      medication_name: result.medication_name,
      ndc_code: result.ndc_code,
      quantity: result.quantity,
      condition: result.condition,
      expiry_date: result.expiry_date,
      description: result.description,
      photo_urls: result.photo_urls,
      status: result.status,
      verification_notes: result.verification_notes,
      verified_by: result.verified_by,
      verified_at: result.verified_at,
      created_at: result.created_at,
      updated_at: result.updated_at
    }));
  } catch (error) {
    console.error('Medication search failed:', error);
    throw error;
  }
};