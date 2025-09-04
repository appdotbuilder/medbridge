import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable } from '../db/schema';
import { getMedicationListings } from '../handlers/get_medication_listings';
import type { CreateUserInput, CreateMedicationListingInput } from '../schema';

// Test data
const testDonor: CreateUserInput = {
  email: 'donor@test.com',
  first_name: 'John',
  last_name: 'Donor',
  phone: '1234567890',
  role: 'donor',
  street_address: '123 Main St',
  city: 'Test City',
  state: 'CA',
  zip_code: '90210'
};

const testPharmacist: CreateUserInput = {
  email: 'pharmacist@test.com',
  first_name: 'Jane',
  last_name: 'Pharmacist',
  phone: '0987654321',
  role: 'pharmacist',
  street_address: '456 Oak Ave',
  city: 'Test City',
  state: 'CA',
  zip_code: '90210',
  license_number: 'PH12345'
};

describe('getMedicationListings', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no listings exist', async () => {
    const result = await getMedicationListings();
    
    expect(result).toEqual([]);
  });

  it('should fetch all medication listings', async () => {
    // Create test donor
    const [donor] = await db.insert(usersTable)
      .values(testDonor)
      .returning()
      .execute();

    // Create test listing
    const testListing: CreateMedicationListingInput = {
      donor_id: donor.id,
      medication_name: 'Test Medication',
      ndc_code: '12345-678-90',
      quantity: 30,
      condition: 'excellent',
      expiry_date: new Date('2025-12-31'),
      description: 'Test description',
      photo_urls: ['https://example.com/photo1.jpg']
    };

    await db.insert(medicationListingsTable)
      .values({
        ...testListing,
        expiry_date: testListing.expiry_date
      })
      .execute();

    const result = await getMedicationListings();

    expect(result).toHaveLength(1);
    expect(result[0].medication_name).toEqual('Test Medication');
    expect(result[0].ndc_code).toEqual('12345-678-90');
    expect(result[0].quantity).toEqual(30);
    expect(result[0].condition).toEqual('excellent');
    expect(result[0].description).toEqual('Test description');
    expect(result[0].photo_urls).toEqual(['https://example.com/photo1.jpg']);
    expect(result[0].status).toEqual('pending_verification');
    expect(result[0].donor_id).toEqual(donor.id);
    expect(result[0].verified_by).toBeNull();
    expect(result[0].verified_at).toBeNull();
    expect(result[0].verification_notes).toBeNull();
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
    expect(result[0].expiry_date).toBeInstanceOf(Date);
    expect(result[0].expiry_date.getFullYear()).toEqual(2025);
  });

  it('should fetch multiple medication listings', async () => {
    // Create test donor
    const [donor] = await db.insert(usersTable)
      .values(testDonor)
      .returning()
      .execute();

    // Create first listing
    const firstListing: CreateMedicationListingInput = {
      donor_id: donor.id,
      medication_name: 'Medication A',
      ndc_code: '11111-111-11',
      quantity: 15,
      condition: 'good',
      expiry_date: new Date('2025-06-30'),
      photo_urls: ['https://example.com/a.jpg']
    };

    // Create second listing
    const secondListing: CreateMedicationListingInput = {
      donor_id: donor.id,
      medication_name: 'Medication B',
      ndc_code: '22222-222-22',
      quantity: 45,
      condition: 'fair',
      expiry_date: new Date('2024-12-15'),
      description: 'Second medication',
      photo_urls: ['https://example.com/b1.jpg', 'https://example.com/b2.jpg']
    };

    await db.insert(medicationListingsTable)
      .values([
        { ...firstListing, expiry_date: firstListing.expiry_date },
        { ...secondListing, expiry_date: secondListing.expiry_date }
      ])
      .execute();

    const result = await getMedicationListings();

    expect(result).toHaveLength(2);
    
    // Check first listing
    const medicationA = result.find(listing => listing.medication_name === 'Medication A');
    expect(medicationA).toBeDefined();
    expect(medicationA!.ndc_code).toEqual('11111-111-11');
    expect(medicationA!.quantity).toEqual(15);
    expect(medicationA!.condition).toEqual('good');
    expect(medicationA!.description).toBeNull();
    expect(medicationA!.photo_urls).toEqual(['https://example.com/a.jpg']);

    // Check second listing
    const medicationB = result.find(listing => listing.medication_name === 'Medication B');
    expect(medicationB).toBeDefined();
    expect(medicationB!.ndc_code).toEqual('22222-222-22');
    expect(medicationB!.quantity).toEqual(45);
    expect(medicationB!.condition).toEqual('fair');
    expect(medicationB!.description).toEqual('Second medication');
    expect(medicationB!.photo_urls).toEqual(['https://example.com/b1.jpg', 'https://example.com/b2.jpg']);
  });

  it('should include verification information when available', async () => {
    // Create test donor and pharmacist
    const [donor] = await db.insert(usersTable)
      .values(testDonor)
      .returning()
      .execute();

    const [pharmacist] = await db.insert(usersTable)
      .values(testPharmacist)
      .returning()
      .execute();

    // Create listing with verification
    const verifiedDate = new Date('2024-01-15T10:30:00Z');
    const testListing = {
      donor_id: donor.id,
      medication_name: 'Verified Medication',
      ndc_code: '99999-999-99',
      quantity: 60,
      condition: 'excellent' as const,
      expiry_date: new Date('2025-08-31'),
      description: 'Verified by pharmacist',
      photo_urls: ['https://example.com/verified.jpg'],
      status: 'available' as const,
      verified_by: pharmacist.id,
      verified_at: verifiedDate,
      verification_notes: 'Medication verified and approved'
    };

    await db.insert(medicationListingsTable)
      .values(testListing)
      .execute();

    const result = await getMedicationListings();

    expect(result).toHaveLength(1);
    expect(result[0].status).toEqual('available');
    expect(result[0].verified_by).toEqual(pharmacist.id);
    expect(result[0].verified_at).toBeInstanceOf(Date);
    expect(result[0].verified_at!.getTime()).toEqual(verifiedDate.getTime());
    expect(result[0].verification_notes).toEqual('Medication verified and approved');
  });

  it('should handle listings with different statuses', async () => {
    // Create test donor
    const [donor] = await db.insert(usersTable)
      .values(testDonor)
      .returning()
      .execute();

    // Create listings with different statuses
    const listings = [
      {
        donor_id: donor.id,
        medication_name: 'Pending Med',
        ndc_code: '11111-111-11',
        quantity: 10,
        condition: 'excellent' as const,
        expiry_date: new Date('2025-12-31'),
        photo_urls: ['https://example.com/pending.jpg'],
        status: 'pending_verification' as const
      },
      {
        donor_id: donor.id,
        medication_name: 'Available Med',
        ndc_code: '22222-222-22',
        quantity: 20,
        condition: 'good' as const,
        expiry_date: new Date('2025-12-31'),
        photo_urls: ['https://example.com/available.jpg'],
        status: 'available' as const
      },
      {
        donor_id: donor.id,
        medication_name: 'Reserved Med',
        ndc_code: '33333-333-33',
        quantity: 30,
        condition: 'fair' as const,
        expiry_date: new Date('2025-12-31'),
        photo_urls: ['https://example.com/reserved.jpg'],
        status: 'reserved' as const
      }
    ];

    await db.insert(medicationListingsTable)
      .values(listings)
      .execute();

    const result = await getMedicationListings();

    expect(result).toHaveLength(3);
    expect(result.map(l => l.status).sort()).toEqual(['available', 'pending_verification', 'reserved']);
    
    const pendingListing = result.find(l => l.status === 'pending_verification');
    expect(pendingListing!.medication_name).toEqual('Pending Med');
    
    const availableListing = result.find(l => l.status === 'available');
    expect(availableListing!.medication_name).toEqual('Available Med');
    
    const reservedListing = result.find(l => l.status === 'reserved');
    expect(reservedListing!.medication_name).toEqual('Reserved Med');
  });

  it('should handle listings from multiple donors', async () => {
    // Create multiple donors
    const [donor1] = await db.insert(usersTable)
      .values(testDonor)
      .returning()
      .execute();

    const secondDonor: CreateUserInput = {
      ...testDonor,
      email: 'donor2@test.com',
      first_name: 'Jane',
      last_name: 'SecondDonor'
    };

    const [donor2] = await db.insert(usersTable)
      .values(secondDonor)
      .returning()
      .execute();

    // Create listings for each donor
    const listings = [
      {
        donor_id: donor1.id,
        medication_name: 'Donor1 Med',
        ndc_code: '11111-111-11',
        quantity: 25,
        condition: 'excellent' as const,
        expiry_date: new Date('2025-12-31'),
        photo_urls: ['https://example.com/donor1.jpg']
      },
      {
        donor_id: donor2.id,
        medication_name: 'Donor2 Med',
        ndc_code: '22222-222-22',
        quantity: 35,
        condition: 'good' as const,
        expiry_date: new Date('2025-12-31'),
        photo_urls: ['https://example.com/donor2.jpg']
      }
    ];

    await db.insert(medicationListingsTable)
      .values(listings)
      .execute();

    const result = await getMedicationListings();

    expect(result).toHaveLength(2);
    
    const donor1Listing = result.find(l => l.donor_id === donor1.id);
    expect(donor1Listing!.medication_name).toEqual('Donor1 Med');
    expect(donor1Listing!.quantity).toEqual(25);
    
    const donor2Listing = result.find(l => l.donor_id === donor2.id);
    expect(donor2Listing!.medication_name).toEqual('Donor2 Med');
    expect(donor2Listing!.quantity).toEqual(35);
  });
});