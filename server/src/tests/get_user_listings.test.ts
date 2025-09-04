import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable } from '../db/schema';
import { getUserListings } from '../handlers/get_user_listings';

describe('getUserListings', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when user has no listings', async () => {
    // Create a user first
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        first_name: 'Test',
        last_name: 'User',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Test St',
        city: 'Test City',
        state: 'TX',
        zip_code: '12345'
      })
      .returning()
      .execute();

    const user = userResult[0];
    const listings = await getUserListings(user.id);

    expect(listings).toEqual([]);
  });

  it('should return all listings for a specific donor', async () => {
    // Create donor user
    const donorResult = await db.insert(usersTable)
      .values({
        email: 'donor@example.com',
        first_name: 'John',
        last_name: 'Donor',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Donor St',
        city: 'Donor City',
        state: 'TX',
        zip_code: '12345'
      })
      .returning()
      .execute();

    const donor = donorResult[0];

    // Create another user to verify filtering works
    const otherUserResult = await db.insert(usersTable)
      .values({
        email: 'other@example.com',
        first_name: 'Other',
        last_name: 'User',
        phone: '9876543210',
        role: 'donor',
        street_address: '456 Other St',
        city: 'Other City',
        state: 'CA',
        zip_code: '54321'
      })
      .returning()
      .execute();

    const otherUser = otherUserResult[0];

    // Create listings for the donor
    await db.insert(medicationListingsTable)
      .values([
        {
          donor_id: donor.id,
          medication_name: 'Aspirin',
          ndc_code: '12345-678-90',
          quantity: 30,
          condition: 'excellent',
          expiry_date: new Date('2025-12-31'),
          description: 'Brand new aspirin tablets',
          photo_urls: ['https://example.com/aspirin.jpg'],
          status: 'available'
        },
        {
          donor_id: donor.id,
          medication_name: 'Ibuprofen',
          ndc_code: '98765-432-10',
          quantity: 20,
          condition: 'good',
          expiry_date: new Date('2024-06-15'),
          description: 'Slightly used ibuprofen',
          photo_urls: ['https://example.com/ibuprofen.jpg'],
          status: 'pending_verification'
        }
      ])
      .execute();

    // Create a listing for the other user to verify filtering
    await db.insert(medicationListingsTable)
      .values({
        donor_id: otherUser.id,
        medication_name: 'Tylenol',
        ndc_code: '11111-222-33',
        quantity: 15,
        condition: 'fair',
        expiry_date: new Date('2024-03-01'),
        description: 'Tylenol tablets',
        photo_urls: ['https://example.com/tylenol.jpg'],
        status: 'available'
      })
      .execute();

    const listings = await getUserListings(donor.id);

    // Should return only the donor's listings
    expect(listings).toHaveLength(2);
    expect(listings.every(listing => listing.donor_id === donor.id)).toBe(true);
    
    // Check that all required fields are present
    listings.forEach(listing => {
      expect(listing.id).toBeDefined();
      expect(listing.donor_id).toEqual(donor.id);
      expect(listing.medication_name).toBeDefined();
      expect(listing.ndc_code).toBeDefined();
      expect(listing.quantity).toBeNumber();
      expect(listing.condition).toBeDefined();
      expect(listing.expiry_date).toBeInstanceOf(Date);
      expect(listing.photo_urls).toBeInstanceOf(Array);
      expect(listing.status).toBeDefined();
      expect(listing.created_at).toBeInstanceOf(Date);
      expect(listing.updated_at).toBeInstanceOf(Date);
    });

    // Check specific medications are included
    const medicationNames = listings.map(listing => listing.medication_name);
    expect(medicationNames).toContain('Aspirin');
    expect(medicationNames).toContain('Ibuprofen');
    expect(medicationNames).not.toContain('Tylenol');
  });

  it('should return listings ordered by created_at descending (newest first)', async () => {
    // Create a donor user
    const donorResult = await db.insert(usersTable)
      .values({
        email: 'donor@example.com',
        first_name: 'John',
        last_name: 'Donor',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Donor St',
        city: 'Donor City',
        state: 'TX',
        zip_code: '12345'
      })
      .returning()
      .execute();

    const donor = donorResult[0];

    // Create listings with different timestamps
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

    await db.insert(medicationListingsTable)
      .values([
        {
          donor_id: donor.id,
          medication_name: 'First Medicine',
          ndc_code: '12345-111-11',
          quantity: 10,
          condition: 'excellent',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['https://example.com/first.jpg'],
          created_at: twoHoursAgo
        },
        {
          donor_id: donor.id,
          medication_name: 'Second Medicine',
          ndc_code: '12345-222-22',
          quantity: 15,
          condition: 'good',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['https://example.com/second.jpg'],
          created_at: oneHourAgo
        },
        {
          donor_id: donor.id,
          medication_name: 'Third Medicine',
          ndc_code: '12345-333-33',
          quantity: 20,
          condition: 'fair',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['https://example.com/third.jpg'],
          created_at: now
        }
      ])
      .execute();

    const listings = await getUserListings(donor.id);

    expect(listings).toHaveLength(3);
    
    // Verify they are ordered by created_at descending (newest first)
    expect(listings[0].medication_name).toEqual('Third Medicine');
    expect(listings[1].medication_name).toEqual('Second Medicine');
    expect(listings[2].medication_name).toEqual('First Medicine');
    
    // Verify timestamps are in descending order
    expect(listings[0].created_at >= listings[1].created_at).toBe(true);
    expect(listings[1].created_at >= listings[2].created_at).toBe(true);
  });

  it('should include all listing statuses and verification information', async () => {
    // Create donor and pharmacist users
    const donorResult = await db.insert(usersTable)
      .values({
        email: 'donor@example.com',
        first_name: 'John',
        last_name: 'Donor',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Donor St',
        city: 'Donor City',
        state: 'TX',
        zip_code: '12345'
      })
      .returning()
      .execute();

    const pharmacistResult = await db.insert(usersTable)
      .values({
        email: 'pharmacist@example.com',
        first_name: 'Jane',
        last_name: 'Pharmacist',
        phone: '5555555555',
        role: 'pharmacist',
        street_address: '789 Pharmacy Ave',
        city: 'Med City',
        state: 'NY',
        zip_code: '67890',
        license_number: 'PHARM123'
      })
      .returning()
      .execute();

    const donor = donorResult[0];
    const pharmacist = pharmacistResult[0];

    // Create listings with different statuses
    await db.insert(medicationListingsTable)
      .values([
        {
          donor_id: donor.id,
          medication_name: 'Pending Medicine',
          ndc_code: '11111-111-11',
          quantity: 10,
          condition: 'excellent',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['https://example.com/pending.jpg'],
          status: 'pending_verification'
        },
        {
          donor_id: donor.id,
          medication_name: 'Available Medicine',
          ndc_code: '22222-222-22',
          quantity: 15,
          condition: 'good',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['https://example.com/available.jpg'],
          status: 'available',
          verified_by: pharmacist.id,
          verified_at: new Date(),
          verification_notes: 'Looks good to go'
        },
        {
          donor_id: donor.id,
          medication_name: 'Rejected Medicine',
          ndc_code: '33333-333-33',
          quantity: 20,
          condition: 'fair',
          expiry_date: new Date('2025-12-31'),
          photo_urls: ['https://example.com/rejected.jpg'],
          status: 'rejected',
          verified_by: pharmacist.id,
          verified_at: new Date(),
          verification_notes: 'Expired medication'
        }
      ])
      .execute();

    const listings = await getUserListings(donor.id);

    expect(listings).toHaveLength(3);

    // Check that all statuses are included
    const statuses = listings.map(listing => listing.status);
    expect(statuses).toContain('pending_verification');
    expect(statuses).toContain('available');
    expect(statuses).toContain('rejected');

    // Verify verification information is included
    const verifiedListings = listings.filter(listing => listing.verified_by !== null);
    expect(verifiedListings).toHaveLength(2);
    
    verifiedListings.forEach(listing => {
      expect(listing.verified_by).toEqual(pharmacist.id);
      expect(listing.verified_at).toBeInstanceOf(Date);
      expect(listing.verification_notes).toBeDefined();
    });

    const pendingListing = listings.find(listing => listing.status === 'pending_verification');
    expect(pendingListing?.verified_by).toBeNull();
    expect(pendingListing?.verified_at).toBeNull();
    expect(pendingListing?.verification_notes).toBeNull();
  });

  it('should handle non-existent user gracefully', async () => {
    const nonExistentUserId = 99999;
    const listings = await getUserListings(nonExistentUserId);
    
    expect(listings).toEqual([]);
  });
});