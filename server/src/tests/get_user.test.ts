import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput } from '../schema';
import { getUser } from '../handlers/get_user';

// Test user input with all required fields
const testUserInput: CreateUserInput = {
  email: 'test@example.com',
  first_name: 'John',
  last_name: 'Doe',
  phone: '1234567890',
  role: 'donor',
  street_address: '123 Main St',
  city: 'Anytown',
  state: 'CA',
  zip_code: '12345',
  license_number: null,
  medical_needs: null,
  insurance_status: null
};

// Test pharmacist user input
const pharmacistInput: CreateUserInput = {
  email: 'pharmacist@example.com',
  first_name: 'Jane',
  last_name: 'Smith',
  phone: '0987654321',
  role: 'pharmacist',
  street_address: '456 Oak Ave',
  city: 'Springfield',
  state: 'NY',
  zip_code: '54321',
  license_number: 'PH12345',
  medical_needs: null,
  insurance_status: null
};

// Test recipient user input
const recipientInput: CreateUserInput = {
  email: 'recipient@example.com',
  first_name: 'Bob',
  last_name: 'Johnson',
  phone: '5555555555',
  role: 'recipient',
  street_address: '789 Pine St',
  city: 'Riverside',
  state: 'TX',
  zip_code: '67890',
  license_number: null,
  medical_needs: 'Diabetes management',
  insurance_status: 'Medicaid'
};

describe('getUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return user when user exists', async () => {
    // Create a user first
    const insertResult = await db.insert(usersTable)
      .values(testUserInput)
      .returning()
      .execute();

    const createdUser = insertResult[0];
    const result = await getUser(createdUser.id);

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(createdUser.id);
    expect(result!.email).toEqual('test@example.com');
    expect(result!.first_name).toEqual('John');
    expect(result!.last_name).toEqual('Doe');
    expect(result!.phone).toEqual('1234567890');
    expect(result!.role).toEqual('donor');
    expect(result!.is_verified).toEqual(false);
    expect(result!.street_address).toEqual('123 Main St');
    expect(result!.city).toEqual('Anytown');
    expect(result!.state).toEqual('CA');
    expect(result!.zip_code).toEqual('12345');
    expect(result!.latitude).toBeNull();
    expect(result!.longitude).toBeNull();
    expect(result!.license_number).toBeNull();
    expect(result!.medical_needs).toBeNull();
    expect(result!.insurance_status).toBeNull();
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return null when user does not exist', async () => {
    const result = await getUser(999);
    expect(result).toBeNull();
  });

  it('should handle pharmacist user with license number', async () => {
    // Create a pharmacist user
    const insertResult = await db.insert(usersTable)
      .values(pharmacistInput)
      .returning()
      .execute();

    const createdUser = insertResult[0];
    const result = await getUser(createdUser.id);

    expect(result).not.toBeNull();
    expect(result!.role).toEqual('pharmacist');
    expect(result!.license_number).toEqual('PH12345');
    expect(result!.medical_needs).toBeNull();
    expect(result!.insurance_status).toBeNull();
  });

  it('should handle recipient user with medical needs and insurance', async () => {
    // Create a recipient user
    const insertResult = await db.insert(usersTable)
      .values(recipientInput)
      .returning()
      .execute();

    const createdUser = insertResult[0];
    const result = await getUser(createdUser.id);

    expect(result).not.toBeNull();
    expect(result!.role).toEqual('recipient');
    expect(result!.license_number).toBeNull();
    expect(result!.medical_needs).toEqual('Diabetes management');
    expect(result!.insurance_status).toEqual('Medicaid');
  });

  it('should handle user with coordinates correctly', async () => {
    // Create user with coordinates
    const userWithCoords = {
      ...testUserInput,
      email: 'coords@example.com'
    };

    const insertResult = await db.insert(usersTable)
      .values({
        ...userWithCoords,
        latitude: 37.7749,
        longitude: -122.4194
      })
      .returning()
      .execute();

    const createdUser = insertResult[0];
    const result = await getUser(createdUser.id);

    expect(result).not.toBeNull();
    expect(result!.latitude).toEqual(37.7749);
    expect(result!.longitude).toEqual(-122.4194);
    expect(typeof result!.latitude).toBe('number');
    expect(typeof result!.longitude).toBe('number');
  });

  it('should return the correct user when multiple users exist', async () => {
    // Create multiple users
    const user1Result = await db.insert(usersTable)
      .values(testUserInput)
      .returning()
      .execute();

    const user2Result = await db.insert(usersTable)
      .values({
        ...pharmacistInput,
        email: 'different@example.com'
      })
      .returning()
      .execute();

    const user1 = user1Result[0];
    const user2 = user2Result[0];

    // Get first user
    const result1 = await getUser(user1.id);
    expect(result1).not.toBeNull();
    expect(result1!.id).toEqual(user1.id);
    expect(result1!.email).toEqual('test@example.com');

    // Get second user
    const result2 = await getUser(user2.id);
    expect(result2).not.toBeNull();
    expect(result2!.id).toEqual(user2.id);
    expect(result2!.email).toEqual('different@example.com');
  });
});