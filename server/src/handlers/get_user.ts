import { db } from '../db';
import { usersTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type User } from '../schema';

export const getUser = async (userId: number): Promise<User | null> => {
  try {
    const result = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1)
      .execute();

    if (result.length === 0) {
      return null;
    }

    const user = result[0];
    return {
      ...user,
      latitude: user.latitude ? parseFloat(user.latitude.toString()) : null,
      longitude: user.longitude ? parseFloat(user.longitude.toString()) : null
    };
  } catch (error) {
    console.error('User retrieval failed:', error);
    throw error;
  }
};