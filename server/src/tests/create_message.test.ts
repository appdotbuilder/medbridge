import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable, medicationRequestsTable, messagesTable } from '../db/schema';
import { type CreateMessageInput } from '../schema';
import { createMessage } from '../handlers/create_message';
import { eq } from 'drizzle-orm';

describe('createMessage', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper to create test data
  const createTestData = async () => {
    // Create donor user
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

    // Create recipient user
    const recipientResult = await db.insert(usersTable)
      .values({
        email: 'recipient@test.com',
        first_name: 'Jane',
        last_name: 'Recipient',
        phone: '9876543210',
        role: 'recipient',
        street_address: '456 Oak Ave',
        city: 'Test City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();

    // Create another user (not involved in the request)
    const otherUserResult = await db.insert(usersTable)
      .values({
        email: 'other@test.com',
        first_name: 'Other',
        last_name: 'User',
        phone: '5555555555',
        role: 'donor',
        street_address: '789 Pine St',
        city: 'Test City',
        state: 'CA',
        zip_code: '12345'
      })
      .returning()
      .execute();

    // Create medication listing
    const listingResult = await db.insert(medicationListingsTable)
      .values({
        donor_id: donorResult[0].id,
        medication_name: 'Test Medication',
        ndc_code: '12345-678-90',
        quantity: 30,
        condition: 'excellent',
        expiry_date: new Date('2025-12-31'),
        photo_urls: [],
        status: 'available'
      })
      .returning()
      .execute();

    // Create medication request
    const requestResult = await db.insert(medicationRequestsTable)
      .values({
        recipient_id: recipientResult[0].id,
        listing_id: listingResult[0].id,
        status: 'pending'
      })
      .returning()
      .execute();

    return {
      donor: donorResult[0],
      recipient: recipientResult[0],
      otherUser: otherUserResult[0],
      listing: listingResult[0],
      request: requestResult[0]
    };
  };

  it('should create message from recipient to donor', async () => {
    const testData = await createTestData();

    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.recipient.id,
      receiver_id: testData.donor.id,
      type: 'text',
      content: 'Hi, is this medication still available?'
    };

    const result = await createMessage(input);

    expect(result.id).toBeDefined();
    expect(result.request_id).toBe(testData.request.id);
    expect(result.sender_id).toBe(testData.recipient.id);
    expect(result.receiver_id).toBe(testData.donor.id);
    expect(result.type).toBe('text');
    expect(result.content).toBe('Hi, is this medication still available?');
    expect(result.read_at).toBeNull();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should create message from donor to recipient', async () => {
    const testData = await createTestData();

    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.donor.id,
      receiver_id: testData.recipient.id,
      type: 'text',
      content: 'Yes, it is still available. When would you like to pick it up?'
    };

    const result = await createMessage(input);

    expect(result.id).toBeDefined();
    expect(result.request_id).toBe(testData.request.id);
    expect(result.sender_id).toBe(testData.donor.id);
    expect(result.receiver_id).toBe(testData.recipient.id);
    expect(result.type).toBe('text');
    expect(result.content).toBe('Yes, it is still available. When would you like to pick it up?');
    expect(result.read_at).toBeNull();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should create system message', async () => {
    const testData = await createTestData();

    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.recipient.id,
      receiver_id: testData.donor.id,
      type: 'system',
      content: 'Pickup location has been updated'
    };

    const result = await createMessage(input);

    expect(result.type).toBe('system');
    expect(result.content).toBe('Pickup location has been updated');
  });

  it('should save message to database', async () => {
    const testData = await createTestData();

    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.recipient.id,
      receiver_id: testData.donor.id,
      type: 'text',
      content: 'Test message content'
    };

    const result = await createMessage(input);

    // Verify message was saved to database
    const savedMessages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.id, result.id))
      .execute();

    expect(savedMessages).toHaveLength(1);
    expect(savedMessages[0].content).toBe('Test message content');
    expect(savedMessages[0].request_id).toBe(testData.request.id);
    expect(savedMessages[0].sender_id).toBe(testData.recipient.id);
    expect(savedMessages[0].receiver_id).toBe(testData.donor.id);
  });

  it('should throw error if request does not exist', async () => {
    const testData = await createTestData();

    const input: CreateMessageInput = {
      request_id: 99999, // Non-existent request ID
      sender_id: testData.recipient.id,
      receiver_id: testData.donor.id,
      type: 'text',
      content: 'This should fail'
    };

    await expect(createMessage(input)).rejects.toThrow(/request not found/i);
  });

  it('should throw error if sender is not involved in the request', async () => {
    const testData = await createTestData();

    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.otherUser.id, // User not involved in this request
      receiver_id: testData.donor.id,
      type: 'text',
      content: 'This should fail'
    };

    await expect(createMessage(input)).rejects.toThrow(/sender must be either/i);
  });

  it('should throw error if receiver is not the correct counterpart', async () => {
    const testData = await createTestData();

    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.recipient.id,
      receiver_id: testData.otherUser.id, // Wrong receiver
      type: 'text',
      content: 'This should fail'
    };

    await expect(createMessage(input)).rejects.toThrow(/invalid receiver/i);
  });

  it('should throw error if request status is rejected', async () => {
    const testData = await createTestData();

    // Update request status to rejected
    await db.update(medicationRequestsTable)
      .set({ status: 'rejected' })
      .where(eq(medicationRequestsTable.id, testData.request.id))
      .execute();

    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.recipient.id,
      receiver_id: testData.donor.id,
      type: 'text',
      content: 'This should fail'
    };

    await expect(createMessage(input)).rejects.toThrow(/cannot send messages.*rejected/i);
  });

  it('should throw error if request status is completed', async () => {
    const testData = await createTestData();

    // Update request status to completed
    await db.update(medicationRequestsTable)
      .set({ status: 'completed' })
      .where(eq(medicationRequestsTable.id, testData.request.id))
      .execute();

    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.recipient.id,
      receiver_id: testData.donor.id,
      type: 'text',
      content: 'This should fail'
    };

    await expect(createMessage(input)).rejects.toThrow(/cannot send messages.*completed/i);
  });

  it('should allow messages for accepted requests', async () => {
    const testData = await createTestData();

    // Update request status to accepted
    await db.update(medicationRequestsTable)
      .set({ status: 'accepted' })
      .where(eq(medicationRequestsTable.id, testData.request.id))
      .execute();

    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.recipient.id,
      receiver_id: testData.donor.id,
      type: 'text',
      content: 'Great! When can I pick it up?'
    };

    const result = await createMessage(input);

    expect(result.content).toBe('Great! When can I pick it up?');
    expect(result.id).toBeDefined();
  });

  it('should allow messages for pending requests', async () => {
    const testData = await createTestData();

    // Request is already in pending status by default
    const input: CreateMessageInput = {
      request_id: testData.request.id,
      sender_id: testData.donor.id,
      receiver_id: testData.recipient.id,
      type: 'text',
      content: 'I can provide this medication'
    };

    const result = await createMessage(input);

    expect(result.content).toBe('I can provide this medication');
    expect(result.id).toBeDefined();
  });
});