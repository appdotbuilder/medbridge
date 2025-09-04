import { db } from '../db';
import { messagesTable, medicationRequestsTable, medicationListingsTable } from '../db/schema';
import { type CreateMessageInput, type Message } from '../schema';
import { eq, and, or } from 'drizzle-orm';

export async function createMessage(input: CreateMessageInput): Promise<Message> {
  try {
    // First, verify the request exists and get the associated listing
    const requestResult = await db
      .select({
        request: medicationRequestsTable,
        listing: medicationListingsTable
      })
      .from(medicationRequestsTable)
      .innerJoin(
        medicationListingsTable,
        eq(medicationRequestsTable.listing_id, medicationListingsTable.id)
      )
      .where(eq(medicationRequestsTable.id, input.request_id))
      .execute();

    if (requestResult.length === 0) {
      throw new Error('Medication request not found');
    }

    const { request, listing } = requestResult[0];

    // Validate that the request is in an active state (not rejected or completed)
    if (request.status === 'rejected' || request.status === 'completed') {
      throw new Error('Cannot send messages for requests in ' + request.status + ' status');
    }

    // Validate that the sender is either the donor or the recipient in the request
    const isValidSender = input.sender_id === request.recipient_id || input.sender_id === listing.donor_id;
    if (!isValidSender) {
      throw new Error('Sender must be either the donor or recipient in this request');
    }

    // Validate that the receiver is the other party in the request
    let expectedReceiverId: number;
    if (input.sender_id === request.recipient_id) {
      expectedReceiverId = listing.donor_id;
    } else {
      expectedReceiverId = request.recipient_id;
    }

    if (input.receiver_id !== expectedReceiverId) {
      throw new Error('Invalid receiver for this request');
    }

    // Insert the message
    const result = await db.insert(messagesTable)
      .values({
        request_id: input.request_id,
        sender_id: input.sender_id,
        receiver_id: input.receiver_id,
        type: input.type,
        content: input.content
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Message creation failed:', error);
    throw error;
  }
}