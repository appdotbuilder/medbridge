import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable } from '../db/schema';
import { type SearchMedicationsInput } from '../schema';
import { searchMedications } from '../handlers/search_medications';

// Test data setup
const createTestUser = async (data: Record<string, any> = {}) => {
  const userData = {
    email: data['email'] || 'donor@example.com',
    first_name: 'John',
    last_name: 'Doe',
    phone: '1234567890',
    role: 'donor' as const,
    street_address: '123 Main St',
    city: 'Test City',
    state: 'NY',
    zip_code: '12345',
    latitude: data['latitude'] !== undefined ? data['latitude'] : 40.7128, // NYC coordinates
    longitude: data['longitude'] !== undefined ? data['longitude'] : -74.0060,
    ...data
  };

  const result = await db.insert(usersTable)
    .values(userData)
    .returning()
    .execute();

  return result[0];
};

const createTestListing = async (donorId: number, data: Record<string, any> = {}) => {
  const listingData = {
    donor_id: donorId,
    medication_name: data['medication_name'] || 'Test Medication',
    ndc_code: '12345-678-90',
    quantity: 30,
    condition: 'excellent' as const,
    expiry_date: new Date('2025-12-31'),
    description: 'Test medication description',
    photo_urls: ['http://example.com/photo1.jpg'],
    status: data['status'] || 'available' as const,
    ...data
  };

  const result = await db.insert(medicationListingsTable)
    .values(listingData)
    .returning()
    .execute();

  return result[0];
};

// Base search input - searching from Manhattan
const baseSearchInput: SearchMedicationsInput = {
  user_latitude: 40.7589, // Manhattan coordinates
  user_longitude: -73.9851,
  radius_miles: 25,
  medication_name: undefined,
  status: undefined
};

describe('searchMedications', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should find medications within radius', async () => {
    // Create donor in NYC (within radius)
    const nearbyDonor = await createTestUser({
      email: 'nearby@example.com',
      latitude: 40.7128, // NYC coordinates - about 3 miles from search point
      longitude: -74.0060
    });

    // Create distant donor (outside radius)
    const distantDonor = await createTestUser({
      email: 'distant@example.com',
      latitude: 34.0522, // Los Angeles coordinates - about 2500 miles away
      longitude: -118.2437
    });

    // Create listings for both donors
    await createTestListing(nearbyDonor.id, { medication_name: 'Nearby Med' });
    await createTestListing(distantDonor.id, { medication_name: 'Distant Med' });

    const results = await searchMedications(baseSearchInput);

    expect(results).toHaveLength(1);
    expect(results[0].medication_name).toEqual('Nearby Med');
    expect(results[0].donor_id).toEqual(nearbyDonor.id);
  });

  it('should filter by medication name', async () => {
    const donor = await createTestUser();
    
    // Create multiple listings with different names
    await createTestListing(donor.id, { medication_name: 'Aspirin' });
    await createTestListing(donor.id, { medication_name: 'Ibuprofen' });
    await createTestListing(donor.id, { medication_name: 'Acetaminophen' });

    const searchInput: SearchMedicationsInput = {
      ...baseSearchInput,
      medication_name: 'Aspirin'
    };

    const results = await searchMedications(searchInput);

    expect(results).toHaveLength(1);
    expect(results[0].medication_name).toEqual('Aspirin');
  });

  it('should perform case-insensitive partial medication name search', async () => {
    const donor = await createTestUser();
    
    await createTestListing(donor.id, { medication_name: 'Acetaminophen Extra Strength' });
    await createTestListing(donor.id, { medication_name: 'Ibuprofen' });

    const searchInput: SearchMedicationsInput = {
      ...baseSearchInput,
      medication_name: 'acetamin'
    };

    const results = await searchMedications(searchInput);

    expect(results).toHaveLength(1);
    expect(results[0].medication_name).toEqual('Acetaminophen Extra Strength');
  });

  it('should only return available medications by default', async () => {
    const donor = await createTestUser();
    
    // Create listings with different statuses
    await createTestListing(donor.id, { 
      medication_name: 'Available Med',
      status: 'available' 
    });
    await createTestListing(donor.id, { 
      medication_name: 'Pending Med',
      status: 'pending_verification' 
    });
    await createTestListing(donor.id, { 
      medication_name: 'Reserved Med',
      status: 'reserved' 
    });

    const results = await searchMedications(baseSearchInput);

    expect(results).toHaveLength(1);
    expect(results[0].medication_name).toEqual('Available Med');
    expect(results[0].status).toEqual('available');
  });

  it('should filter by specific status when provided', async () => {
    const donor = await createTestUser();
    
    await createTestListing(donor.id, { 
      medication_name: 'Available Med',
      status: 'available' 
    });
    await createTestListing(donor.id, { 
      medication_name: 'Reserved Med',
      status: 'reserved' 
    });

    const searchInput: SearchMedicationsInput = {
      ...baseSearchInput,
      status: 'reserved'
    };

    const results = await searchMedications(searchInput);

    expect(results).toHaveLength(1);
    expect(results[0].medication_name).toEqual('Reserved Med');
    expect(results[0].status).toEqual('reserved');
  });

  it('should exclude donors without coordinates', async () => {
    // Create donor without coordinates
    const donorWithoutCoords = await createTestUser({
      email: 'nocoords@example.com',
      latitude: null,
      longitude: null
    });

    // Create donor with coordinates
    const donorWithCoords = await createTestUser({
      email: 'withcoords@example.com'
    });

    // Create listings for both
    await createTestListing(donorWithoutCoords.id, { medication_name: 'No Coords Med' });
    await createTestListing(donorWithCoords.id, { medication_name: 'With Coords Med' });

    const results = await searchMedications(baseSearchInput);

    expect(results).toHaveLength(1);
    expect(results[0].medication_name).toEqual('With Coords Med');
  });

  it('should return results ordered by distance (closest first)', async () => {
    // Create donor closer to search point
    const closerDonor = await createTestUser({
      email: 'closer@example.com',
      latitude: 40.7589, // Exact same as search point
      longitude: -73.9851
    });

    // Create donor further from search point
    const furtherDonor = await createTestUser({
      email: 'further@example.com',
      latitude: 40.6892, // Brooklyn - further from Manhattan
      longitude: -73.9442
    });

    // Create listings
    await createTestListing(furtherDonor.id, { medication_name: 'Further Med' });
    await createTestListing(closerDonor.id, { medication_name: 'Closer Med' });

    const results = await searchMedications(baseSearchInput);

    expect(results).toHaveLength(2);
    // Closer medication should be first
    expect(results[0].medication_name).toEqual('Closer Med');
    expect(results[1].medication_name).toEqual('Further Med');
  });

  it('should respect custom radius', async () => {
    // Create donor about 10 miles away from search point
    const donor = await createTestUser({
      latitude: 40.6782, // Brooklyn coordinates - about 6 miles from Manhattan
      longitude: -73.9442
    });

    await createTestListing(donor.id, { medication_name: 'Brooklyn Med' });

    // Search with small radius (should not find)
    const smallRadiusSearch: SearchMedicationsInput = {
      ...baseSearchInput,
      radius_miles: 3
    };

    const smallRadiusResults = await searchMedications(smallRadiusSearch);
    expect(smallRadiusResults).toHaveLength(0);

    // Search with large radius (should find)
    const largeRadiusSearch: SearchMedicationsInput = {
      ...baseSearchInput,
      radius_miles: 15
    };

    const largeRadiusResults = await searchMedications(largeRadiusSearch);
    expect(largeRadiusResults).toHaveLength(1);
    expect(largeRadiusResults[0].medication_name).toEqual('Brooklyn Med');
  });

  it('should return empty array when no medications match criteria', async () => {
    const donor = await createTestUser();
    await createTestListing(donor.id, { medication_name: 'Aspirin' });

    const searchInput: SearchMedicationsInput = {
      ...baseSearchInput,
      medication_name: 'Nonexistent Medication'
    };

    const results = await searchMedications(searchInput);

    expect(results).toHaveLength(0);
  });

  it('should combine all filters correctly', async () => {
    // Create nearby donor
    const nearbyDonor = await createTestUser({
      latitude: 40.7128, // NYC coordinates
      longitude: -74.0060
    });

    // Create distant donor
    const distantDonor = await createTestUser({
      email: 'distant@example.com',
      latitude: 34.0522, // Los Angeles
      longitude: -118.2437
    });

    // Create various listings
    await createTestListing(nearbyDonor.id, { 
      medication_name: 'Aspirin',
      status: 'available'
    });
    await createTestListing(nearbyDonor.id, { 
      medication_name: 'Ibuprofen',
      status: 'available'
    });
    await createTestListing(nearbyDonor.id, { 
      medication_name: 'Aspirin',
      status: 'reserved'
    });
    await createTestListing(distantDonor.id, { 
      medication_name: 'Aspirin',
      status: 'available'
    });

    const searchInput: SearchMedicationsInput = {
      ...baseSearchInput,
      medication_name: 'Aspirin',
      status: 'available'
    };

    const results = await searchMedications(searchInput);

    // Should only find nearby available aspirin
    expect(results).toHaveLength(1);
    expect(results[0].medication_name).toEqual('Aspirin');
    expect(results[0].status).toEqual('available');
    expect(results[0].donor_id).toEqual(nearbyDonor.id);
  });

  it('should return proper MedicationListing structure', async () => {
    const donor = await createTestUser();
    const listing = await createTestListing(donor.id, {
      medication_name: 'Test Medication',
      ndc_code: '12345-678-90',
      quantity: 30,
      condition: 'excellent',
      description: 'Test description',
      verification_notes: 'Verified notes',
      verified_by: donor.id,
      verified_at: new Date()
    });

    const results = await searchMedications(baseSearchInput);

    expect(results).toHaveLength(1);
    const result = results[0];

    // Verify all required fields are present and have correct types
    expect(typeof result.id).toBe('number');
    expect(typeof result.donor_id).toBe('number');
    expect(typeof result.medication_name).toBe('string');
    expect(typeof result.ndc_code).toBe('string');
    expect(typeof result.quantity).toBe('number');
    expect(result.condition).toBe('excellent');
    expect(result.expiry_date).toBeInstanceOf(Date);
    expect(Array.isArray(result.photo_urls)).toBe(true);
    expect(result.status).toBe('available');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify specific values
    expect(result.medication_name).toEqual('Test Medication');
    expect(result.donor_id).toEqual(donor.id);
    expect(result.quantity).toEqual(30);
  });
});