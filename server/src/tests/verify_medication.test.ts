import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable, auditLogsTable } from '../db/schema';
import { type VerifyMedicationInput } from '../schema';
import { verifyMedication } from '../handlers/verify_medication';
import { eq } from 'drizzle-orm';

// Test data
const pharmacistData = {
  email: 'pharmacist@test.com',
  first_name: 'John',
  last_name: 'Pharmacist',
  phone: '1234567890',
  role: 'pharmacist' as const,
  street_address: '123 Test St',
  city: 'Test City',
  state: 'TX',
  zip_code: '12345'
};

const donorData = {
  email: 'donor@test.com',
  first_name: 'Jane',
  last_name: 'Donor',
  phone: '9876543210',
  role: 'donor' as const,
  street_address: '456 Donor Ave',
  city: 'Donor City',
  state: 'CA',
  zip_code: '54321'
};

const listingData = {
  medication_name: 'Test Medicine',
  ndc_code: '12345-678-90',
  quantity: 30,
  condition: 'excellent' as const,
  expiry_date: new Date('2025-12-31'),
  description: 'Test medication listing',
  photo_urls: ['https://example.com/photo1.jpg'],
  status: 'pending_verification' as const
};

describe('verifyMedication', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should approve a medication listing', async () => {
    // Create prerequisite data
    const [pharmacist] = await db.insert(usersTable)
      .values(pharmacistData)
      .returning()
      .execute();

    const [donor] = await db.insert(usersTable)
      .values(donorData)
      .returning()
      .execute();

    const [listing] = await db.insert(medicationListingsTable)
      .values({
        ...listingData,
        donor_id: donor.id
      })
      .returning()
      .execute();

    const input: VerifyMedicationInput = {
      listing_id: listing.id,
      pharmacist_id: pharmacist.id,
      approved: true,
      notes: 'Medication verified successfully'
    };

    const result = await verifyMedication(input);

    // Verify the listing was updated correctly
    expect(result.status).toEqual('available');
    expect(result.verification_notes).toEqual('Medication verified successfully');
    expect(result.verified_by).toEqual(pharmacist.id);
    expect(result.verified_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should reject a medication listing', async () => {
    // Create prerequisite data
    const [pharmacist] = await db.insert(usersTable)
      .values(pharmacistData)
      .returning()
      .execute();

    const [donor] = await db.insert(usersTable)
      .values(donorData)
      .returning()
      .execute();

    const [listing] = await db.insert(medicationListingsTable)
      .values({
        ...listingData,
        donor_id: donor.id
      })
      .returning()
      .execute();

    const input: VerifyMedicationInput = {
      listing_id: listing.id,
      pharmacist_id: pharmacist.id,
      approved: false,
      notes: 'Expired medication detected'
    };

    const result = await verifyMedication(input);

    // Verify the listing was rejected
    expect(result.status).toEqual('rejected');
    expect(result.verification_notes).toEqual('Expired medication detected');
    expect(result.verified_by).toEqual(pharmacist.id);
    expect(result.verified_at).toBeInstanceOf(Date);
  });

  it('should save verification to database', async () => {
    // Create prerequisite data
    const [pharmacist] = await db.insert(usersTable)
      .values(pharmacistData)
      .returning()
      .execute();

    const [donor] = await db.insert(usersTable)
      .values(donorData)
      .returning()
      .execute();

    const [listing] = await db.insert(medicationListingsTable)
      .values({
        ...listingData,
        donor_id: donor.id
      })
      .returning()
      .execute();

    const input: VerifyMedicationInput = {
      listing_id: listing.id,
      pharmacist_id: pharmacist.id,
      approved: true,
      notes: 'All checks passed'
    };

    await verifyMedication(input);

    // Verify the listing was updated in the database
    const updatedListing = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.id, listing.id))
      .execute();

    expect(updatedListing).toHaveLength(1);
    expect(updatedListing[0].status).toEqual('available');
    expect(updatedListing[0].verification_notes).toEqual('All checks passed');
    expect(updatedListing[0].verified_by).toEqual(pharmacist.id);
    expect(updatedListing[0].verified_at).toBeInstanceOf(Date);
  });

  it('should create audit log entry', async () => {
    // Create prerequisite data
    const [pharmacist] = await db.insert(usersTable)
      .values(pharmacistData)
      .returning()
      .execute();

    const [donor] = await db.insert(usersTable)
      .values(donorData)
      .returning()
      .execute();

    const [listing] = await db.insert(medicationListingsTable)
      .values({
        ...listingData,
        donor_id: donor.id
      })
      .returning()
      .execute();

    const input: VerifyMedicationInput = {
      listing_id: listing.id,
      pharmacist_id: pharmacist.id,
      approved: true,
      notes: 'Audit test'
    };

    await verifyMedication(input);

    // Verify audit log was created
    const auditLogs = await db.select()
      .from(auditLogsTable)
      .where(eq(auditLogsTable.user_id, pharmacist.id))
      .execute();

    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].action).toEqual('verify_medication');
    expect(auditLogs[0].entity_type).toEqual('medication_listing');
    expect(auditLogs[0].entity_id).toEqual(listing.id);
    expect(auditLogs[0].details).toEqual({
      approved: true,
      notes: 'Audit test',
      previous_status: 'pending_verification'
    });
  });

  it('should handle verification without notes', async () => {
    // Create prerequisite data
    const [pharmacist] = await db.insert(usersTable)
      .values(pharmacistData)
      .returning()
      .execute();

    const [donor] = await db.insert(usersTable)
      .values(donorData)
      .returning()
      .execute();

    const [listing] = await db.insert(medicationListingsTable)
      .values({
        ...listingData,
        donor_id: donor.id
      })
      .returning()
      .execute();

    const input: VerifyMedicationInput = {
      listing_id: listing.id,
      pharmacist_id: pharmacist.id,
      approved: true
    };

    const result = await verifyMedication(input);

    expect(result.status).toEqual('available');
    expect(result.verification_notes).toBeNull();
    expect(result.verified_by).toEqual(pharmacist.id);
  });

  it('should throw error if verifier is not a pharmacist', async () => {
    // Create non-pharmacist user
    const [donor] = await db.insert(usersTable)
      .values(donorData)
      .returning()
      .execute();

    const [listing] = await db.insert(medicationListingsTable)
      .values({
        ...listingData,
        donor_id: donor.id
      })
      .returning()
      .execute();

    const input: VerifyMedicationInput = {
      listing_id: listing.id,
      pharmacist_id: donor.id, // Using donor ID instead of pharmacist
      approved: true
    };

    await expect(verifyMedication(input)).rejects.toThrow(/verifier must be a pharmacist/i);
  });

  it('should throw error if pharmacist does not exist', async () => {
    // Create donor and listing without pharmacist
    const [donor] = await db.insert(usersTable)
      .values(donorData)
      .returning()
      .execute();

    const [listing] = await db.insert(medicationListingsTable)
      .values({
        ...listingData,
        donor_id: donor.id
      })
      .returning()
      .execute();

    const input: VerifyMedicationInput = {
      listing_id: listing.id,
      pharmacist_id: 99999, // Non-existent pharmacist ID
      approved: true
    };

    await expect(verifyMedication(input)).rejects.toThrow(/verifier must be a pharmacist/i);
  });

  it('should throw error if listing does not exist', async () => {
    // Create pharmacist only
    const [pharmacist] = await db.insert(usersTable)
      .values(pharmacistData)
      .returning()
      .execute();

    const input: VerifyMedicationInput = {
      listing_id: 99999, // Non-existent listing ID
      pharmacist_id: pharmacist.id,
      approved: true
    };

    await expect(verifyMedication(input)).rejects.toThrow(/medication listing not found/i);
  });

  it('should throw error if listing is not pending verification', async () => {
    // Create prerequisite data
    const [pharmacist] = await db.insert(usersTable)
      .values(pharmacistData)
      .returning()
      .execute();

    const [donor] = await db.insert(usersTable)
      .values(donorData)
      .returning()
      .execute();

    // Create listing that's already available
    const [listing] = await db.insert(medicationListingsTable)
      .values({
        ...listingData,
        donor_id: donor.id,
        status: 'available' // Not pending verification
      })
      .returning()
      .execute();

    const input: VerifyMedicationInput = {
      listing_id: listing.id,
      pharmacist_id: pharmacist.id,
      approved: true
    };

    await expect(verifyMedication(input)).rejects.toThrow(/listing is not pending verification/i);
  });
});