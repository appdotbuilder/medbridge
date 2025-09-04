import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable } from '../db/schema';
import { getPendingVerifications } from '../handlers/get_pending_verifications';

describe('getPendingVerifications', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no pending verifications exist', async () => {
    const result = await getPendingVerifications();
    expect(result).toEqual([]);
  });

  it('should return only listings with pending_verification status', async () => {
    // Create test donor user
    const [donor] = await db.insert(usersTable)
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

    // Create listings with different statuses
    await db.insert(medicationListingsTable)
      .values([
        {
          donor_id: donor.id,
          medication_name: 'Pending Med 1',
          ndc_code: '12345-678-90',
          quantity: 30,
          condition: 'excellent',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['photo1.jpg'],
          status: 'pending_verification'
        },
        {
          donor_id: donor.id,
          medication_name: 'Available Med',
          ndc_code: '98765-432-10',
          quantity: 20,
          condition: 'good',
          expiry_date: new Date('2025-06-30'),
          photo_urls: ['photo2.jpg'],
          status: 'available'
        },
        {
          donor_id: donor.id,
          medication_name: 'Pending Med 2',
          ndc_code: '11111-222-33',
          quantity: 15,
          condition: 'fair',
          expiry_date: new Date('2025-03-15'),
          photo_urls: ['photo3.jpg'],
          status: 'pending_verification'
        }
      ])
      .execute();

    const result = await getPendingVerifications();

    expect(result).toHaveLength(2);
    expect(result.every(listing => listing.status === 'pending_verification')).toBe(true);
    
    // Verify specific medication names
    const medicationNames = result.map(listing => listing.medication_name);
    expect(medicationNames).toContain('Pending Med 1');
    expect(medicationNames).toContain('Pending Med 2');
    expect(medicationNames).not.toContain('Available Med');
  });

  it('should return listings ordered by created_at descending (newest first)', async () => {
    // Create test donor user
    const [donor] = await db.insert(usersTable)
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

    // Create listings with different timestamps
    const oldDate = new Date('2024-01-01T10:00:00Z');
    const newDate = new Date('2024-01-02T10:00:00Z');

    await db.insert(medicationListingsTable)
      .values([
        {
          donor_id: donor.id,
          medication_name: 'Older Listing',
          ndc_code: '12345-678-90',
          quantity: 30,
          condition: 'excellent',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['photo1.jpg'],
          status: 'pending_verification',
          created_at: oldDate
        },
        {
          donor_id: donor.id,
          medication_name: 'Newer Listing',
          ndc_code: '98765-432-10',
          quantity: 20,
          condition: 'good',
          expiry_date: new Date('2025-06-30'),
          photo_urls: ['photo2.jpg'],
          status: 'pending_verification',
          created_at: newDate
        }
      ])
      .execute();

    const result = await getPendingVerifications();

    expect(result).toHaveLength(2);
    expect(result[0].medication_name).toBe('Newer Listing');
    expect(result[1].medication_name).toBe('Older Listing');
    expect(result[0].created_at > result[1].created_at).toBe(true);
  });

  it('should return complete listing information including all fields', async () => {
    // Create test donor user
    const [donor] = await db.insert(usersTable)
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

    const testExpiry = new Date('2025-12-31T23:59:59Z');
    
    await db.insert(medicationListingsTable)
      .values({
        donor_id: donor.id,
        medication_name: 'Test Medication',
        ndc_code: '12345-678-90',
        quantity: 30,
        condition: 'excellent',
        expiry_date: testExpiry,
        description: 'Test description',
        photo_urls: ['photo1.jpg', 'photo2.jpg'],
        status: 'pending_verification'
      })
      .execute();

    const result = await getPendingVerifications();

    expect(result).toHaveLength(1);
    const listing = result[0];
    
    // Verify all required fields are present
    expect(listing.id).toBeDefined();
    expect(listing.donor_id).toBe(donor.id);
    expect(listing.medication_name).toBe('Test Medication');
    expect(listing.ndc_code).toBe('12345-678-90');
    expect(listing.quantity).toBe(30);
    expect(listing.condition).toBe('excellent');
    expect(listing.expiry_date).toEqual(testExpiry);
    expect(listing.description).toBe('Test description');
    expect(listing.photo_urls).toEqual(['photo1.jpg', 'photo2.jpg']);
    expect(listing.status).toBe('pending_verification');
    expect(listing.verification_notes).toBeNull();
    expect(listing.verified_by).toBeNull();
    expect(listing.verified_at).toBeNull();
    expect(listing.created_at).toBeInstanceOf(Date);
    expect(listing.updated_at).toBeInstanceOf(Date);
  });

  it('should handle multiple donors with pending listings', async () => {
    // Create multiple donor users
    const [donor1] = await db.insert(usersTable)
      .values({
        email: 'donor1@test.com',
        first_name: 'John',
        last_name: 'Donor1',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Main St',
        city: 'Test City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();

    const [donor2] = await db.insert(usersTable)
      .values({
        email: 'donor2@test.com',
        first_name: 'Jane',
        last_name: 'Donor2',
        phone: '0987654321',
        role: 'donor',
        street_address: '456 Oak Ave',
        city: 'Test City',
        state: 'CA',
        zip_code: '54321'
      })
      .returning()
      .execute();

    // Create listings for both donors
    await db.insert(medicationListingsTable)
      .values([
        {
          donor_id: donor1.id,
          medication_name: 'Med from Donor 1',
          ndc_code: '12345-678-90',
          quantity: 30,
          condition: 'excellent',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['photo1.jpg'],
          status: 'pending_verification'
        },
        {
          donor_id: donor2.id,
          medication_name: 'Med from Donor 2',
          ndc_code: '98765-432-10',
          quantity: 20,
          condition: 'good',
          expiry_date: new Date('2025-06-30'),
          photo_urls: ['photo2.jpg'],
          status: 'pending_verification'
        }
      ])
      .execute();

    const result = await getPendingVerifications();

    expect(result).toHaveLength(2);
    
    const donorIds = result.map(listing => listing.donor_id);
    expect(donorIds).toContain(donor1.id);
    expect(donorIds).toContain(donor2.id);
    
    const medicationNames = result.map(listing => listing.medication_name);
    expect(medicationNames).toContain('Med from Donor 1');
    expect(medicationNames).toContain('Med from Donor 2');
  });

  it('should not return listings that have been verified or rejected', async () => {
    // Create test users
    const [donor] = await db.insert(usersTable)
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

    const [pharmacist] = await db.insert(usersTable)
      .values({
        email: 'pharmacist@test.com',
        first_name: 'Dr.',
        last_name: 'Pharmacist',
        phone: '1111111111',
        role: 'pharmacist',
        street_address: '789 Medical Blvd',
        city: 'Test City',
        state: 'CA',
        zip_code: '11111',
        license_number: 'PHARM12345'
      })
      .returning()
      .execute();

    // Create listings with different statuses
    await db.insert(medicationListingsTable)
      .values([
        {
          donor_id: donor.id,
          medication_name: 'Pending Med',
          ndc_code: '12345-678-90',
          quantity: 30,
          condition: 'excellent',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['photo1.jpg'],
          status: 'pending_verification'
        },
        {
          donor_id: donor.id,
          medication_name: 'Available Med',
          ndc_code: '98765-432-10',
          quantity: 20,
          condition: 'good',
          expiry_date: new Date('2025-06-30'),
          photo_urls: ['photo2.jpg'],
          status: 'available',
          verified_by: pharmacist.id,
          verified_at: new Date()
        },
        {
          donor_id: donor.id,
          medication_name: 'Rejected Med',
          ndc_code: '11111-222-33',
          quantity: 15,
          condition: 'fair',
          expiry_date: new Date('2025-03-15'),
          photo_urls: ['photo3.jpg'],
          status: 'rejected',
          verified_by: pharmacist.id,
          verified_at: new Date(),
          verification_notes: 'Expired medication'
        }
      ])
      .execute();

    const result = await getPendingVerifications();

    expect(result).toHaveLength(1);
    expect(result[0].medication_name).toBe('Pending Med');
    expect(result[0].status).toBe('pending_verification');
  });
});