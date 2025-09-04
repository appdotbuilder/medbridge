import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable, medicationRequestsTable, messagesTable } from '../db/schema';
import { getMessages } from '../handlers/get_messages';
import { eq, and } from 'drizzle-orm';

describe('getMessages', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let donorId: number;
  let recipientId: number;
  let listingId: number;
  let requestId: number;

  beforeEach(async () => {
    // Create donor user
    const donor = await db.insert(usersTable)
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
    donorId = donor[0].id;

    // Create recipient user
    const recipient = await db.insert(usersTable)
      .values({
        email: 'recipient@test.com',
        first_name: 'Jane',
        last_name: 'Recipient',
        phone: '1234567891',
        role: 'recipient',
        street_address: '456 Oak St',
        city: 'Test City',
        state: 'NY',
        zip_code: '12345'
      })
      .returning()
      .execute();
    recipientId = recipient[0].id;

    // Create medication listing
    const listing = await db.insert(medicationListingsTable)
      .values({
        donor_id: donorId,
        medication_name: 'Test Medication',
        ndc_code: '12345-678-90',
        quantity: 30,
        condition: 'excellent',
        expiry_date: new Date('2025-12-31'),
        photo_urls: ['http://example.com/photo.jpg'],
        status: 'available'
      })
      .returning()
      .execute();
    listingId = listing[0].id;

    // Create medication request
    const request = await db.insert(medicationRequestsTable)
      .values({
        recipient_id: recipientId,
        listing_id: listingId,
        status: 'pending',
        message: 'I need this medication'
      })
      .returning()
      .execute();
    requestId = request[0].id;
  });

  it('should return messages for a valid request', async () => {
    // Create test messages
    await db.insert(messagesTable)
      .values([
        {
          request_id: requestId,
          sender_id: recipientId,
          receiver_id: donorId,
          type: 'text',
          content: 'Hello, I would like this medication'
        },
        {
          request_id: requestId,
          sender_id: donorId,
          receiver_id: recipientId,
          type: 'text',
          content: 'Sure, when would you like to pick it up?'
        }
      ])
      .execute();

    const messages = await getMessages(requestId, donorId);

    expect(messages).toHaveLength(2);
    expect(messages[0].content).toBe('Hello, I would like this medication');
    expect(messages[1].content).toBe('Sure, when would you like to pick it up?');
    expect(messages[0].sender_id).toBe(recipientId);
    expect(messages[1].sender_id).toBe(donorId);
  });

  it('should order messages by creation time (oldest first)', async () => {
    const now = new Date();
    const earlier = new Date(now.getTime() - 60000); // 1 minute earlier

    // Create messages with specific timestamps
    await db.insert(messagesTable)
      .values([
        {
          request_id: requestId,
          sender_id: donorId,
          receiver_id: recipientId,
          type: 'text',
          content: 'Second message',
          created_at: now
        },
        {
          request_id: requestId,
          sender_id: recipientId,
          receiver_id: donorId,
          type: 'text',
          content: 'First message',
          created_at: earlier
        }
      ])
      .execute();

    const messages = await getMessages(requestId, donorId);

    expect(messages).toHaveLength(2);
    expect(messages[0].content).toBe('First message');
    expect(messages[1].content).toBe('Second message');
    expect(messages[0].created_at <= messages[1].created_at).toBe(true);
  });

  it('should mark unread messages as read when fetched by receiver', async () => {
    // Create unread message to donor
    const messageResult = await db.insert(messagesTable)
      .values({
        request_id: requestId,
        sender_id: recipientId,
        receiver_id: donorId,
        type: 'text',
        content: 'Unread message to donor'
      })
      .returning()
      .execute();

    const messageId = messageResult[0].id;

    // Verify message is initially unread
    let message = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.id, messageId))
      .execute();
    expect(message[0].read_at).toBeNull();

    // Fetch messages as donor (receiver)
    const messages = await getMessages(requestId, donorId);

    expect(messages).toHaveLength(1);
    expect(messages[0].read_at).toBeInstanceOf(Date);

    // Verify message is marked as read in database
    message = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.id, messageId))
      .execute();
    expect(message[0].read_at).toBeInstanceOf(Date);
  });

  it('should not mark messages as read when fetched by sender', async () => {
    // Create message from donor to recipient
    const messageResult = await db.insert(messagesTable)
      .values({
        request_id: requestId,
        sender_id: donorId,
        receiver_id: recipientId,
        type: 'text',
        content: 'Message from donor'
      })
      .returning()
      .execute();

    const messageId = messageResult[0].id;

    // Fetch messages as donor (sender)
    const messages = await getMessages(requestId, donorId);

    expect(messages).toHaveLength(1);
    expect(messages[0].read_at).toBeNull();

    // Verify message remains unread in database
    const message = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.id, messageId))
      .execute();
    expect(message[0].read_at).toBeNull();
  });

  it('should allow recipient to fetch messages', async () => {
    await db.insert(messagesTable)
      .values({
        request_id: requestId,
        sender_id: donorId,
        receiver_id: recipientId,
        type: 'text',
        content: 'Message to recipient'
      })
      .execute();

    const messages = await getMessages(requestId, recipientId);

    expect(messages).toHaveLength(1);
    expect(messages[0].content).toBe('Message to recipient');
  });

  it('should allow donor to fetch messages', async () => {
    await db.insert(messagesTable)
      .values({
        request_id: requestId,
        sender_id: recipientId,
        receiver_id: donorId,
        type: 'text',
        content: 'Message to donor'
      })
      .execute();

    const messages = await getMessages(requestId, donorId);

    expect(messages).toHaveLength(1);
    expect(messages[0].content).toBe('Message to donor');
  });

  it('should throw error for non-existent request', async () => {
    const nonExistentRequestId = 99999;

    await expect(getMessages(nonExistentRequestId, donorId))
      .rejects.toThrow(/medication request not found/i);
  });

  it('should throw error when user is not authorized', async () => {
    // Create unauthorized user
    const unauthorizedUser = await db.insert(usersTable)
      .values({
        email: 'unauthorized@test.com',
        first_name: 'Unauthorized',
        last_name: 'User',
        phone: '1234567892',
        role: 'donor',
        street_address: '789 Pine St',
        city: 'Test City',
        state: 'NY',
        zip_code: '12345'
      })
      .returning()
      .execute();

    await expect(getMessages(requestId, unauthorizedUser[0].id))
      .rejects.toThrow(/user not authorized/i);
  });

  it('should return empty array when no messages exist', async () => {
    const messages = await getMessages(requestId, donorId);

    expect(messages).toHaveLength(0);
  });

  it('should handle system messages correctly', async () => {
    await db.insert(messagesTable)
      .values({
        request_id: requestId,
        sender_id: donorId,
        receiver_id: recipientId,
        type: 'system',
        content: 'Request status updated'
      })
      .execute();

    const messages = await getMessages(requestId, recipientId);

    expect(messages).toHaveLength(1);
    expect(messages[0].type).toBe('system');
    expect(messages[0].content).toBe('Request status updated');
  });

  it('should only mark unread messages for current user as read', async () => {
    // Create messages in both directions
    const message1 = await db.insert(messagesTable)
      .values({
        request_id: requestId,
        sender_id: recipientId,
        receiver_id: donorId,
        type: 'text',
        content: 'Message to donor'
      })
      .returning()
      .execute();

    const message2 = await db.insert(messagesTable)
      .values({
        request_id: requestId,
        sender_id: donorId,
        receiver_id: recipientId,
        type: 'text',
        content: 'Message to recipient'
      })
      .returning()
      .execute();

    // Donor fetches messages - should only mark message1 as read
    await getMessages(requestId, donorId);

    // Check that only message1 is marked as read
    const messages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.request_id, requestId))
      .execute();

    const donorMessage = messages.find(m => m.id === message1[0].id);
    const recipientMessage = messages.find(m => m.id === message2[0].id);

    expect(donorMessage?.read_at).toBeInstanceOf(Date);
    expect(recipientMessage?.read_at).toBeNull();
  });
});