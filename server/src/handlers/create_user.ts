import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput, type User } from '../schema';

export const createUser = async (input: CreateUserInput): Promise<User> => {
  try {
    // Insert user record
    const result = await db.insert(usersTable)
      .values({
        email: input.email,
        first_name: input.first_name,
        last_name: input.last_name,
        phone: input.phone,
        role: input.role,
        is_verified: false,
        street_address: input.street_address,
        city: input.city,
        state: input.state,
        zip_code: input.zip_code,
        latitude: null, // TODO: Implement geocoding in the future
        longitude: null, // TODO: Implement geocoding in the future
        license_number: input.license_number || null,
        medical_needs: input.medical_needs || null,
        insurance_status: input.insurance_status || null
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('User creation failed:', error);
    throw error;
  }
};