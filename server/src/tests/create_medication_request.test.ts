import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable, medicationRequestsTable, auditLogsTable } from '../db/schema';
import { type CreateMedicationRequestInput } from '../schema';
import { createMedicationRequest } from '../handlers/create_medication_request';
import { eq, and } from 'drizzle-orm';

describe('createMedicationRequest', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let donorId: number;
  let recipientId: number;
  let listingId: number;
  let testInput: CreateMedicationRequestInput;

  beforeEach(async () => {
    // Create a donor user
    const donorResult = await db.insert(usersTable)
      .values({
        email: 'donor@test.com',
        first_name: 'John',
        last_name: 'Donor',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Main St',
        city: 'Test City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();
    donorId = donorResult[0].id;

    // Create a recipient user
    const recipientResult = await db.insert(usersTable)
      .values({
        email: 'recipient@test.com',
        first_name: 'Jane',
        last_name: 'Recipient',
        phone: '0987654321',
        role: 'recipient',
        street_address: '456 Oak Ave',
        city: 'Test City',
        state: 'CA',
        zip_code: '12345',
        medical_needs: 'Diabetes medication',
        insurance_status: 'uninsured'
      })
      .returning()
      .execute();
    recipientId = recipientResult[0].id;

    // Create an available medication listing
    const listingResult = await db.insert(medicationListingsTable)
      .values({
        donor_id: donorId,
        medication_name: 'Insulin',
        ndc_code: '12345-678-90',
        quantity: 3,
        condition: 'excellent',
        expiry_date: new Date('2025-12-31'),
        description: 'Unopened insulin vials',
        photo_urls: ['https://example.com/photo1.jpg'],
        status: 'available'
      })
      .returning()
      .execute();
    listingId = listingResult[0].id;

    testInput = {
      recipient_id: recipientId,
      listing_id: listingId,
      message: 'I really need this medication for my diabetes'
    };
  });

  it('should create a medication request successfully', async () => {
    const result = await createMedicationRequest(testInput);

    // Verify basic fields
    expect(result.recipient_id).toBe(recipientId);
    expect(result.listing_id).toBe(listingId);
    expect(result.status).toBe('pending');
    expect(result.message).toBe(testInput.message || null);
    expect(result.pickup_location).toBeNull();
    expect(result.pickup_time).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save medication request to database', async () => {
    const result = await createMedicationRequest(testInput);

    const requests = await db.select()
      .from(medicationRequestsTable)
      .where(eq(medicationRequestsTable.id, result.id))
      .execute();

    expect(requests).toHaveLength(1);
    expect(requests[0].recipient_id).toBe(recipientId);
    expect(requests[0].listing_id).toBe(listingId);
    expect(requests[0].status).toBe('pending');
    expect(requests[0].message).toBe(testInput.message || null);
  });

  it('should update listing status to reserved', async () => {
    await createMedicationRequest(testInput);

    const listings = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.id, listingId))
      .execute();

    expect(listings).toHaveLength(1);
    expect(listings[0].status).toBe('reserved');
  });

  it('should create audit log entry', async () => {
    const result = await createMedicationRequest(testInput);

    const auditLogs = await db.select()
      .from(auditLogsTable)
      .where(and(
        eq(auditLogsTable.user_id, recipientId),
        eq(auditLogsTable.action, 'create_medication_request'),
        eq(auditLogsTable.entity_id, result.id)
      ))
      .execute();

    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].entity_type).toBe('medication_request');
    expect(auditLogs[0].details).toEqual({
      listing_id: listingId,
      message: testInput.message || null
    });
  });

  it('should work without optional message', async () => {
    const inputWithoutMessage: CreateMedicationRequestInput = {
      recipient_id: recipientId,
      listing_id: listingId
    };

    const result = await createMedicationRequest(inputWithoutMessage);

    expect(result.recipient_id).toBe(recipientId);
    expect(result.listing_id).toBe(listingId);
    expect(result.message).toBeNull();
    expect(result.status).toBe('pending');
  });

  it('should throw error if recipient does not exist', async () => {
    const inputWithInvalidRecipient = {
      ...testInput,
      recipient_id: 99999
    };

    await expect(createMedicationRequest(inputWithInvalidRecipient))
      .rejects
      .toThrow(/recipient not found or user is not a recipient/i);
  });

  it('should throw error if user is not a recipient', async () => {
    // Use donor ID instead of recipient ID
    const inputWithWrongRole = {
      ...testInput,
      recipient_id: donorId
    };

    await expect(createMedicationRequest(inputWithWrongRole))
      .rejects
      .toThrow(/recipient not found or user is not a recipient/i);
  });

  it('should throw error if listing does not exist', async () => {
    const inputWithInvalidListing = {
      ...testInput,
      listing_id: 99999
    };

    await expect(createMedicationRequest(inputWithInvalidListing))
      .rejects
      .toThrow(/medication listing not found or not available/i);
  });

  it('should throw error if listing is not available', async () => {
    // Update listing to be reserved
    await db.update(medicationListingsTable)
      .set({ status: 'reserved' })
      .where(eq(medicationListingsTable.id, listingId))
      .execute();

    await expect(createMedicationRequest(testInput))
      .rejects
      .toThrow(/medication listing not found or not available/i);
  });

  it('should throw error if request already exists', async () => {
    // Create first request
    await createMedicationRequest(testInput);

    // Create another available listing for the same donor
    const newListingResult = await db.insert(medicationListingsTable)
      .values({
        donor_id: donorId,
        medication_name: 'Metformin',
        ndc_code: '98765-432-10',
        quantity: 5,
        condition: 'good',
        expiry_date: new Date('2025-06-30'),
        photo_urls: [],
        status: 'available'
      })
      .returning()
      .execute();

    // Reset the original listing to available to test duplicate request prevention
    await db.update(medicationListingsTable)
      .set({ status: 'available' })
      .where(eq(medicationListingsTable.id, listingId))
      .execute();

    // Try to create another request for the same listing
    await expect(createMedicationRequest(testInput))
      .rejects
      .toThrow(/a request for this medication listing already exists/i);
  });

  it('should handle different listing statuses correctly', async () => {
    // Test with pending_verification status
    await db.update(medicationListingsTable)
      .set({ status: 'pending_verification' })
      .where(eq(medicationListingsTable.id, listingId))
      .execute();

    await expect(createMedicationRequest(testInput))
      .rejects
      .toThrow(/medication listing not found or not available/i);

    // Test with transferred status
    await db.update(medicationListingsTable)
      .set({ status: 'transferred' })
      .where(eq(medicationListingsTable.id, listingId))
      .execute();

    await expect(createMedicationRequest(testInput))
      .rejects
      .toThrow(/medication listing not found or not available/i);
  });
});