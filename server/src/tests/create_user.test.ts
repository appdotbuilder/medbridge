import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput } from '../schema';
import { createUser } from '../handlers/create_user';
import { eq } from 'drizzle-orm';

// Test inputs for different user roles
const donorInput: CreateUserInput = {
  email: 'donor@test.com',
  first_name: 'John',
  last_name: 'Donor',
  phone: '1234567890',
  role: 'donor',
  street_address: '123 Main St',
  city: 'Austin',
  state: 'TX',
  zip_code: '78701'
};

const recipientInput: CreateUserInput = {
  email: 'recipient@test.com',
  first_name: 'Jane',
  last_name: 'Recipient',
  phone: '0987654321',
  role: 'recipient',
  street_address: '456 Oak Ave',
  city: 'Dallas',
  state: 'TX',
  zip_code: '75201',
  medical_needs: 'Diabetes management',
  insurance_status: 'Medicaid'
};

const pharmacistInput: CreateUserInput = {
  email: 'pharmacist@test.com',
  first_name: 'Dr. Bob',
  last_name: 'Pharmacist',
  phone: '5555555555',
  role: 'pharmacist',
  street_address: '789 Pharmacy Blvd',
  city: 'Houston',
  state: 'TX',
  zip_code: '77001',
  license_number: 'TX12345'
};

describe('createUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a donor user', async () => {
    const result = await createUser(donorInput);

    // Basic field validation
    expect(result.email).toEqual('donor@test.com');
    expect(result.first_name).toEqual('John');
    expect(result.last_name).toEqual('Donor');
    expect(result.phone).toEqual('1234567890');
    expect(result.role).toEqual('donor');
    expect(result.is_verified).toBe(false);
    expect(result.street_address).toEqual('123 Main St');
    expect(result.city).toEqual('Austin');
    expect(result.state).toEqual('TX');
    expect(result.zip_code).toEqual('78701');
    expect(result.latitude).toBeNull();
    expect(result.longitude).toBeNull();
    expect(result.license_number).toBeNull();
    expect(result.medical_needs).toBeNull();
    expect(result.insurance_status).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a recipient user with medical info', async () => {
    const result = await createUser(recipientInput);

    expect(result.email).toEqual('recipient@test.com');
    expect(result.first_name).toEqual('Jane');
    expect(result.last_name).toEqual('Recipient');
    expect(result.role).toEqual('recipient');
    expect(result.medical_needs).toEqual('Diabetes management');
    expect(result.insurance_status).toEqual('Medicaid');
    expect(result.license_number).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a pharmacist user with license number', async () => {
    const result = await createUser(pharmacistInput);

    expect(result.email).toEqual('pharmacist@test.com');
    expect(result.first_name).toEqual('Dr. Bob');
    expect(result.last_name).toEqual('Pharmacist');
    expect(result.role).toEqual('pharmacist');
    expect(result.license_number).toEqual('TX12345');
    expect(result.medical_needs).toBeNull();
    expect(result.insurance_status).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save user to database', async () => {
    const result = await createUser(donorInput);

    // Query using proper drizzle syntax
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].email).toEqual('donor@test.com');
    expect(users[0].first_name).toEqual('John');
    expect(users[0].last_name).toEqual('Donor');
    expect(users[0].role).toEqual('donor');
    expect(users[0].is_verified).toBe(false);
    expect(users[0].created_at).toBeInstanceOf(Date);
    expect(users[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle duplicate email addresses', async () => {
    // Create first user
    await createUser(donorInput);

    // Try to create second user with same email
    const duplicateInput: CreateUserInput = {
      ...donorInput,
      first_name: 'Different',
      last_name: 'User'
    };

    await expect(createUser(duplicateInput))
      .rejects.toThrow(/duplicate key value violates unique constraint|unique constraint/i);
  });

  it('should handle optional fields correctly', async () => {
    const minimalInput: CreateUserInput = {
      email: 'minimal@test.com',
      first_name: 'Min',
      last_name: 'User',
      phone: '1111111111',
      role: 'donor',
      street_address: '999 Simple St',
      city: 'Simple',
      state: 'TX',
      zip_code: '12345'
      // No optional fields provided
    };

    const result = await createUser(minimalInput);

    expect(result.license_number).toBeNull();
    expect(result.medical_needs).toBeNull();
    expect(result.insurance_status).toBeNull();
    expect(result.latitude).toBeNull();
    expect(result.longitude).toBeNull();
    expect(result.is_verified).toBe(false);
  });

  it('should create users with different roles', async () => {
    // Create one user of each role
    const donor = await createUser(donorInput);
    const recipient = await createUser(recipientInput);
    const pharmacist = await createUser(pharmacistInput);

    // Verify all users are created with correct roles
    expect(donor.role).toEqual('donor');
    expect(recipient.role).toEqual('recipient');
    expect(pharmacist.role).toEqual('pharmacist');

    // Verify they all have different IDs
    expect(donor.id).not.toEqual(recipient.id);
    expect(recipient.id).not.toEqual(pharmacist.id);
    expect(donor.id).not.toEqual(pharmacist.id);
  });
});