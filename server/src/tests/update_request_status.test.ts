import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable, medicationRequestsTable, auditLogsTable } from '../db/schema';
import { type UpdateRequestStatusInput, type CreateUserInput, type CreateMedicationListingInput, type CreateMedicationRequestInput } from '../schema';
import { updateRequestStatus } from '../handlers/update_request_status';
import { eq } from 'drizzle-orm';

describe('updateRequestStatus', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let donor: any;
  let recipient: any;
  let listing: any;
  let request: any;

  beforeEach(async () => {
    // Create test users
    const donorInput: CreateUserInput = {
      email: 'donor@example.com',
      first_name: 'John',
      last_name: 'Donor',
      phone: '1234567890',
      role: 'donor',
      street_address: '123 Main St',
      city: 'City',
      state: 'CA',
      zip_code: '12345'
    };

    const recipientInput: CreateUserInput = {
      email: 'recipient@example.com',
      first_name: 'Jane',
      last_name: 'Recipient',
      phone: '0987654321',
      role: 'recipient',
      street_address: '456 Oak Ave',
      city: 'City',
      state: 'CA',
      zip_code: '12345',
      medical_needs: 'Diabetes medication',
      insurance_status: 'Medicaid'
    };

    const donors = await db.insert(usersTable).values(donorInput).returning().execute();
    const recipients = await db.insert(usersTable).values(recipientInput).returning().execute();
    
    donor = donors[0];
    recipient = recipients[0];

    // Create test medication listing
    const listingInput: CreateMedicationListingInput = {
      donor_id: donor.id,
      medication_name: 'Test Medication',
      ndc_code: '12345-678-90',
      quantity: 30,
      condition: 'excellent',
      expiry_date: new Date('2025-12-31'),
      description: 'Test medication listing',
      photo_urls: []
    };

    const listings = await db.insert(medicationListingsTable)
      .values({
        ...listingInput,
        photo_urls: listingInput.photo_urls,
        status: 'available'
      })
      .returning()
      .execute();
    
    listing = listings[0];

    // Create test medication request
    const requestInput: CreateMedicationRequestInput = {
      recipient_id: recipient.id,
      listing_id: listing.id,
      message: 'I need this medication'
    };

    const requests = await db.insert(medicationRequestsTable)
      .values({
        recipient_id: requestInput.recipient_id,
        listing_id: requestInput.listing_id,
        message: requestInput.message,
        status: 'pending'
      })
      .returning()
      .execute();
    
    request = requests[0];
  });

  it('should update request status from pending to accepted', async () => {
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'accepted',
      pickup_location: '123 Pickup St',
      pickup_time: new Date('2024-01-15T10:00:00Z')
    };

    const result = await updateRequestStatus(input);

    expect(result.status).toEqual('accepted');
    expect(result.pickup_location).toEqual('123 Pickup St');
    expect(result.pickup_time).toBeInstanceOf(Date);
    expect(result.pickup_time?.toISOString()).toEqual('2024-01-15T10:00:00.000Z');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update listing status to reserved when request is accepted', async () => {
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'accepted'
    };

    await updateRequestStatus(input);

    const updatedListings = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.id, listing.id))
      .execute();

    expect(updatedListings[0].status).toEqual('reserved');
    expect(updatedListings[0].updated_at).toBeInstanceOf(Date);
  });

  it('should update request status from accepted to completed', async () => {
    // First accept the request
    await updateRequestStatus({
      request_id: request.id,
      status: 'accepted'
    });

    // Then complete it
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'completed'
    };

    const result = await updateRequestStatus(input);

    expect(result.status).toEqual('completed');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update listing status to transferred when request is completed', async () => {
    // First accept the request
    await updateRequestStatus({
      request_id: request.id,
      status: 'accepted'
    });

    // Then complete it
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'completed'
    };

    await updateRequestStatus(input);

    const updatedListings = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.id, listing.id))
      .execute();

    expect(updatedListings[0].status).toEqual('transferred');
  });

  it('should update request status from pending to rejected', async () => {
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'rejected'
    };

    const result = await updateRequestStatus(input);

    expect(result.status).toEqual('rejected');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should set listing back to available when request is rejected and no other accepted requests exist', async () => {
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'rejected'
    };

    await updateRequestStatus(input);

    const updatedListings = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.id, listing.id))
      .execute();

    expect(updatedListings[0].status).toEqual('available');
  });

  it('should preserve existing pickup details when not provided in update', async () => {
    // First, accept with pickup details
    await updateRequestStatus({
      request_id: request.id,
      status: 'accepted',
      pickup_location: 'Original Location',
      pickup_time: new Date('2024-01-15T10:00:00Z')
    });

    // Then complete without changing pickup details
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'completed'
    };

    const result = await updateRequestStatus(input);

    expect(result.status).toEqual('completed');
    expect(result.pickup_location).toEqual('Original Location');
    expect(result.pickup_time?.toISOString()).toEqual('2024-01-15T10:00:00.000Z');
  });

  it('should create audit log entry for status update', async () => {
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'accepted',
      pickup_location: '123 Pickup St'
    };

    await updateRequestStatus(input);

    const auditLogs = await db.select()
      .from(auditLogsTable)
      .where(eq(auditLogsTable.entity_id, request.id))
      .execute();

    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].action).toEqual('update_request_status');
    expect(auditLogs[0].entity_type).toEqual('medication_request');
    expect(auditLogs[0].entity_id).toEqual(request.id);
    expect(auditLogs[0].details).toMatchObject({
      previous_status: 'pending',
      new_status: 'accepted',
      pickup_location: '123 Pickup St',
      listing_id: listing.id
    });
  });

  it('should throw error for invalid status transition', async () => {
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'completed' // Can't go directly from pending to completed
    };

    await expect(updateRequestStatus(input)).rejects.toThrow(/Invalid status transition/i);
  });

  it('should throw error for non-existent request', async () => {
    const input: UpdateRequestStatusInput = {
      request_id: 99999,
      status: 'accepted'
    };

    await expect(updateRequestStatus(input)).rejects.toThrow(/Medication request not found/i);
  });

  it('should not allow transitions from rejected status', async () => {
    // First reject the request
    await updateRequestStatus({
      request_id: request.id,
      status: 'rejected'
    });

    // Try to accept after rejection - should fail
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'accepted'
    };

    await expect(updateRequestStatus(input)).rejects.toThrow(/Invalid status transition/i);
  });

  it('should not allow transitions from completed status', async () => {
    // First accept then complete the request
    await updateRequestStatus({
      request_id: request.id,
      status: 'accepted'
    });

    await updateRequestStatus({
      request_id: request.id,
      status: 'completed'
    });

    // Try to change status after completion - should fail
    const input: UpdateRequestStatusInput = {
      request_id: request.id,
      status: 'pending'
    };

    await expect(updateRequestStatus(input)).rejects.toThrow(/Invalid status transition/i);
  });

  it('should handle multiple requests for same listing correctly', async () => {
    // Create a second request for the same listing
    const secondRequest = await db.insert(medicationRequestsTable)
      .values({
        recipient_id: recipient.id,
        listing_id: listing.id,
        message: 'Second request',
        status: 'pending'
      })
      .returning()
      .execute();

    // Accept the first request
    await updateRequestStatus({
      request_id: request.id,
      status: 'accepted'
    });

    // Reject the second request
    await updateRequestStatus({
      request_id: secondRequest[0].id,
      status: 'rejected'
    });

    // Listing should still be reserved because first request is accepted
    const updatedListings = await db.select()
      .from(medicationListingsTable)
      .where(eq(medicationListingsTable.id, listing.id))
      .execute();

    expect(updatedListings[0].status).toEqual('reserved');
  });
});