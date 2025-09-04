import { db } from '../db';
import { messagesTable, medicationRequestsTable, medicationListingsTable } from '../db/schema';
import { type Message } from '../schema';
import { eq, and, or, asc, isNull } from 'drizzle-orm';

export async function getMessages(requestId: number, userId: number): Promise<Message[]> {
  try {
    // First, validate that the user is either the donor or recipient in the request
    const request = await db.select({
      recipient_id: medicationRequestsTable.recipient_id,
      donor_id: medicationListingsTable.donor_id
    })
      .from(medicationRequestsTable)
      .innerJoin(medicationListingsTable, eq(medicationRequestsTable.listing_id, medicationListingsTable.id))
      .where(eq(medicationRequestsTable.id, requestId))
      .execute();

    if (request.length === 0) {
      throw new Error('Medication request not found');
    }

    const { recipient_id, donor_id } = request[0];
    
    // Check if user is either donor or recipient
    if (userId !== recipient_id && userId !== donor_id) {
      throw new Error('User not authorized to view messages for this request');
    }

    // Fetch all messages for the request, ordered by creation time (oldest first)
    const messages = await db.select()
      .from(messagesTable)
      .where(eq(messagesTable.request_id, requestId))
      .orderBy(asc(messagesTable.created_at))
      .execute();

    // Mark messages as read if they were sent to the current user
    const unreadMessages = messages.filter(message => 
      message.receiver_id === userId && message.read_at === null
    );

    if (unreadMessages.length > 0) {
      const messageIds = unreadMessages.map(message => message.id);
      
      // Update all unread messages for this user to mark them as read
      const readTimestamp = new Date();
      await db.update(messagesTable)
        .set({ read_at: readTimestamp })
        .where(and(
          eq(messagesTable.request_id, requestId),
          eq(messagesTable.receiver_id, userId),
          isNull(messagesTable.read_at)
        ))
        .execute();

      // Return updated messages with read_at timestamps
      const updatedMessages = messages.map(message => {
        if (messageIds.includes(message.id)) {
          return {
            ...message,
            read_at: readTimestamp
          };
        }
        return message;
      });

      return updatedMessages;
    }

    return messages;
  } catch (error) {
    console.error('Failed to get messages:', error);
    throw error;
  }
}