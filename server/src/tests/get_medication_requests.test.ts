import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable, medicationRequestsTable } from '../db/schema';
import { getMedicationRequests } from '../handlers/get_medication_requests';

describe('getMedicationRequests', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return recipient requests for recipient user', async () => {
    // Create test users
    const [donor] = await db.insert(usersTable)
      .values({
        email: 'donor@example.com',
        first_name: 'Jane',
        last_name: 'Donor',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Main St',
        city: 'City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();

    const [recipient] = await db.insert(usersTable)
      .values({
        email: 'recipient@example.com',
        first_name: 'John',
        last_name: 'Recipient',
        phone: '9876543210',
        role: 'recipient',
        street_address: '456 Oak Ave',
        city: 'City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();

    // Create medication listing
    const [listing] = await db.insert(medicationListingsTable)
      .values({
        donor_id: donor.id,
        medication_name: 'Test Medication',
        ndc_code: '12345-678-90',
        quantity: 30,
        condition: 'good',
        expiry_date: new Date('2025-12-31'),
        photo_urls: ['photo1.jpg'],
        status: 'available'
      })
      .returning()
      .execute();

    // Create medication request
    const [request] = await db.insert(medicationRequestsTable)
      .values({
        recipient_id: recipient.id,
        listing_id: listing.id,
        status: 'pending',
        message: 'I need this medication'
      })
      .returning()
      .execute();

    const result = await getMedicationRequests(recipient.id);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(request.id);
    expect(result[0].recipient_id).toBe(recipient.id);
    expect(result[0].listing_id).toBe(listing.id);
    expect(result[0].status).toBe('pending');
    expect(result[0].message).toBe('I need this medication');
    expect(result[0].created_at).toBeInstanceOf(Date);
  });

  it('should return listing requests for donor user', async () => {
    // Create test users
    const [donor] = await db.insert(usersTable)
      .values({
        email: 'donor@example.com',
        first_name: 'Jane',
        last_name: 'Donor',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Main St',
        city: 'City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();

    const [recipient] = await db.insert(usersTable)
      .values({
        email: 'recipient@example.com',
        first_name: 'John',
        last_name: 'Recipient',
        phone: '9876543210',
        role: 'recipient',
        street_address: '456 Oak Ave',
        city: 'City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();

    // Create medication listing
    const [listing] = await db.insert(medicationListingsTable)
      .values({
        donor_id: donor.id,
        medication_name: 'Donor Medication',
        ndc_code: '98765-432-10',
        quantity: 60,
        condition: 'excellent',
        expiry_date: new Date('2025-06-30'),
        photo_urls: ['photo2.jpg'],
        status: 'available'
      })
      .returning()
      .execute();

    // Create medication request from recipient
    const [request] = await db.insert(medicationRequestsTable)
      .values({
        recipient_id: recipient.id,
        listing_id: listing.id,
        status: 'accepted',
        message: 'Thank you for sharing this medication'
      })
      .returning()
      .execute();

    const result = await getMedicationRequests(donor.id);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(request.id);
    expect(result[0].recipient_id).toBe(recipient.id);
    expect(result[0].listing_id).toBe(listing.id);
    expect(result[0].status).toBe('accepted');
    expect(result[0].message).toBe('Thank you for sharing this medication');
  });

  it('should return multiple requests for user with both roles', async () => {
    // Create users
    const [user1] = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        first_name: 'Multi',
        last_name: 'User',
        phone: '1111111111',
        role: 'donor',
        street_address: '111 First St',
        city: 'City',
        state: 'CA',
        zip_code: '11111'
      })
      .returning()
      .execute();

    const [user2] = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        first_name: 'Other',
        last_name: 'User',
        phone: '2222222222',
        role: 'recipient',
        street_address: '222 Second St',
        city: 'City',
        state: 'CA',
        zip_code: '22222'
      })
      .returning()
      .execute();

    // Create listings - one by user1, one by user2
    const [listing1] = await db.insert(medicationListingsTable)
      .values({
        donor_id: user1.id,
        medication_name: 'Med 1',
        ndc_code: '11111-111-11',
        quantity: 10,
        condition: 'good',
        expiry_date: new Date('2025-03-31'),
        photo_urls: ['photo3.jpg'],
        status: 'available'
      })
      .returning()
      .execute();

    const [listing2] = await db.insert(medicationListingsTable)
      .values({
        donor_id: user2.id,
        medication_name: 'Med 2',
        ndc_code: '22222-222-22',
        quantity: 20,
        condition: 'fair',
        expiry_date: new Date('2025-09-30'),
        photo_urls: ['photo4.jpg'],
        status: 'available'
      })
      .returning()
      .execute();

    // Create requests: user1 requests from user2's listing, user2 requests from user1's listing
    await db.insert(medicationRequestsTable)
      .values([
        {
          recipient_id: user1.id,  // user1 as recipient
          listing_id: listing2.id, // requesting from user2's listing
          status: 'pending'
        },
        {
          recipient_id: user2.id,  // user2 as recipient  
          listing_id: listing1.id, // requesting from user1's listing
          status: 'accepted'
        }
      ])
      .execute();

    const result = await getMedicationRequests(user1.id);

    expect(result).toHaveLength(2);
    // Should include both: user1's own request and request for user1's listing
    const statuses = result.map(r => r.status).sort();
    expect(statuses).toEqual(['accepted', 'pending']);
  });

  it('should return empty array when user has no requests', async () => {
    // Create a user with no requests
    const [user] = await db.insert(usersTable)
      .values({
        email: 'lonely@example.com',
        first_name: 'Lonely',
        last_name: 'User',
        phone: '0000000000',
        role: 'recipient',
        street_address: '000 Empty St',
        city: 'City',
        state: 'CA',
        zip_code: '00000'
      })
      .returning()
      .execute();

    const result = await getMedicationRequests(user.id);

    expect(result).toHaveLength(0);
  });

  it('should return requests with different statuses', async () => {
    // Create test users
    const [donor] = await db.insert(usersTable)
      .values({
        email: 'donor@example.com',
        first_name: 'Jane',
        last_name: 'Donor',
        phone: '1234567890',
        role: 'donor',
        street_address: '123 Main St',
        city: 'City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();

    const [recipient] = await db.insert(usersTable)
      .values({
        email: 'recipient@example.com',
        first_name: 'John',
        last_name: 'Recipient',
        phone: '9876543210',
        role: 'recipient',
        street_address: '456 Oak Ave',
        city: 'City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();

    // Create medication listing
    const [listing] = await db.insert(medicationListingsTable)
      .values({
        donor_id: donor.id,
        medication_name: 'Multi Status Med',
        ndc_code: '55555-555-55',
        quantity: 100,
        condition: 'excellent',
        expiry_date: new Date('2025-12-31'),
        photo_urls: ['photo5.jpg'],
        status: 'available'
      })
      .returning()
      .execute();

    // Create requests with different statuses
    await db.insert(medicationRequestsTable)
      .values([
        {
          recipient_id: recipient.id,
          listing_id: listing.id,
          status: 'pending'
        },
        {
          recipient_id: recipient.id,
          listing_id: listing.id,
          status: 'accepted'
        },
        {
          recipient_id: recipient.id,
          listing_id: listing.id,
          status: 'rejected'
        },
        {
          recipient_id: recipient.id,
          listing_id: listing.id,
          status: 'completed'
        }
      ])
      .execute();

    const result = await getMedicationRequests(donor.id);

    expect(result).toHaveLength(4);
    const statuses = result.map(r => r.status).sort();
    expect(statuses).toEqual(['accepted', 'completed', 'pending', 'rejected']);
  });
});