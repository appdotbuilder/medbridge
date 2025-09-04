import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable } from '../db/schema';
import { type CreateMedicationListingInput } from '../schema';
import { createMedicationListing } from '../handlers/create_medication_listing';
import { eq } from 'drizzle-orm';

describe('createMedicationListing', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let donorId: number;
  let recipientId: number;

  beforeEach(async () => {
    // Create test users
    const donors = await db.insert(usersTable)
      .values({
        email: 'donor@test.com',
        first_name: 'John',
        last_name: 'Donor',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Main St',
        city: 'Test City',
        state: 'NY',
        zip_code: '12345'
      })
      .returning()
      .execute();

    const recipients = await db.insert(usersTable)
      .values({
        email: 'recipient@test.com',
        first_name: 'Jane',
        last_name: 'Recipient',
        phone: '0987654321',
        role: 'recipient',
        street_address: '456 Oak Ave',
        city: 'Test City',
        state: 'NY',
        zip_code: '12345'
      })
      .returning()
      .execute();

    donorId = donors[0].id;
    recipientId = recipients[0].id;
  });

  const testInput: CreateMedicationListingInput = {
    donor_id: 0, // Will be set in tests
    medication_name: 'Amoxicillin',
    ndc_code: '12345-678-90',
    quantity: 30,
    condition: 'excellent',
    expiry_date: new Date('2025-12-31'),
    description: 'Unused antibiotics from recent prescription',
    photo_urls: ['https://example.com/photo1.jpg', 'https://example.com/photo2.jpg']
  };

  it('should create a medication listing', async () => {
    const input = { ...testInput, donor_id: donorId };
    const result = await createMedicationListing(input);

    // Basic field validation
    expect(result.donor_id).toEqual(donorId);
    expect(result.medication_name).toEqual('Amoxicillin');
    expect(result.ndc_code).toEqual('12345-678-90');
    expect(result.quantity).toEqual(30);
    expect(result.condition).toEqual('excellent');
    expect(result.expiry_date).toEqual(new Date('2025-12-31'));
    expect(result.description).toEqual('Unused antibiotics from recent prescription');
    expect(result.photo_urls).toEqual(['https://example.com/photo1.jpg', 'https://example.com/photo2.jpg']);
    expect(result.status).toEqual('pending_verification');
    expect(result.verification_notes).toBeNull();
    expect(result.verified_by).toBeNull();
    expect(result.verified_at).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save listing to database', async () => {
    const input = { ...testInput, donor_id: donorId };
    const result = await createMedicationListing(input);

    // Query database to verify
    const listings = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.id, result.id))
      .execute();

    expect(listings).toHaveLength(1);
    expect(listings[0].medication_name).toEqual('Amoxicillin');
    expect(listings[0].ndc_code).toEqual('12345-678-90');
    expect(listings[0].quantity).toEqual(30);
    expect(listings[0].condition).toEqual('excellent');
    expect(listings[0].status).toEqual('pending_verification');
    expect(listings[0].created_at).toBeInstanceOf(Date);
  });

  it('should handle null description', async () => {
    const input = { 
      ...testInput, 
      donor_id: donorId, 
      description: undefined // Will be converted to null
    };
    const result = await createMedicationListing(input);

    expect(result.description).toBeNull();
  });

  it('should handle empty photo urls array', async () => {
    const input = { 
      ...testInput, 
      donor_id: donorId, 
      photo_urls: []
    };
    const result = await createMedicationListing(input);

    expect(result.photo_urls).toEqual([]);
  });

  it('should throw error when donor does not exist', async () => {
    const input = { ...testInput, donor_id: 99999 };

    await expect(createMedicationListing(input)).rejects.toThrow(/donor not found/i);
  });

  it('should throw error when user is not a donor', async () => {
    const input = { ...testInput, donor_id: recipientId };

    await expect(createMedicationListing(input)).rejects.toThrow(/must have donor role/i);
  });

  it('should always set status to pending_verification', async () => {
    const input = { ...testInput, donor_id: donorId };
    const result = await createMedicationListing(input);

    expect(result.status).toEqual('pending_verification');
    
    // Verify in database as well
    const listings = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.id, result.id))
      .execute();

    expect(listings[0].status).toEqual('pending_verification');
  });
});