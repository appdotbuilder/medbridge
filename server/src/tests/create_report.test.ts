import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, medicationListingsTable, reportsTable, auditLogsTable } from '../db/schema';
import { type CreateReportInput } from '../schema';
import { createReport } from '../handlers/create_report';
import { eq } from 'drizzle-orm';

// Test data setup
let testReporter: { id: number };
let testReportedUser: { id: number };
let testDonor: { id: number };
let testListing: { id: number };

const createTestUsers = async () => {
  // Create reporter
  const reporterResult = await db.insert(usersTable)
    .values({
      email: 'reporter@test.com',
      first_name: 'Reporter',
      last_name: 'User',
      phone: '1234567890',
      role: 'recipient',
      street_address: '123 Reporter St',
      city: 'Test City',
      state: 'NY',
      zip_code: '12345'
    })
    .returning()
    .execute();
  
  testReporter = reporterResult[0];

  // Create reported user
  const reportedUserResult = await db.insert(usersTable)
    .values({
      email: 'reported@test.com',
      first_name: 'Reported',
      last_name: 'User',
      phone: '0987654321',
      role: 'donor',
      street_address: '456 Reported Ave',
      city: 'Test City',
      state: 'NY',
      zip_code: '12345'
    })
    .returning()
    .execute();
  
  testReportedUser = reportedUserResult[0];

  // Create donor for listing
  const donorResult = await db.insert(usersTable)
    .values({
      email: 'donor@test.com',
      first_name: 'Donor',
      last_name: 'User',
      phone: '5555555555',
      role: 'donor',
      street_address: '789 Donor Blvd',
      city: 'Test City',
      state: 'NY',
      zip_code: '12345'
    })
    .returning()
    .execute();
  
  testDonor = donorResult[0];

  // Create test listing
  const listingResult = await db.insert(medicationListingsTable)
    .values({
      donor_id: testDonor.id,
      medication_name: 'Test Medication',
      ndc_code: '12345-678-90',
      quantity: 30,
      condition: 'good',
      expiry_date: new Date('2025-12-31'),
      photo_urls: ['http://example.com/photo.jpg']
    })
    .returning()
    .execute();
  
  testListing = listingResult[0];
};

describe('createReport', () => {
  beforeEach(async () => {
    await createDB();
    await createTestUsers();
  });
  
  afterEach(resetDB);

  it('should create a report for a user', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      reported_user_id: testReportedUser.id,
      reason: 'Inappropriate behavior',
      description: 'User was being rude and unprofessional in messages'
    };

    const result = await createReport(input);

    // Verify report fields
    expect(result.reporter_id).toEqual(testReporter.id);
    expect(result.reported_user_id).toEqual(testReportedUser.id);
    expect(result.listing_id).toBeNull();
    expect(result.reason).toEqual('Inappropriate behavior');
    expect(result.description).toEqual('User was being rude and unprofessional in messages');
    expect(result.status).toEqual('pending');
    expect(result.resolved_by).toBeNull();
    expect(result.resolved_at).toBeNull();
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should create a report for a listing', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      listing_id: testListing.id,
      reason: 'Suspicious listing',
      description: 'This listing appears to be fake or fraudulent'
    };

    const result = await createReport(input);

    // Verify report fields
    expect(result.reporter_id).toEqual(testReporter.id);
    expect(result.reported_user_id).toBeNull();
    expect(result.listing_id).toEqual(testListing.id);
    expect(result.reason).toEqual('Suspicious listing');
    expect(result.description).toEqual('This listing appears to be fake or fraudulent');
    expect(result.status).toEqual('pending');
  });

  it('should create a report for both user and listing', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      reported_user_id: testReportedUser.id,
      listing_id: testListing.id,
      reason: 'Multiple violations',
      description: 'User and their listing both violate community guidelines'
    };

    const result = await createReport(input);

    expect(result.reported_user_id).toEqual(testReportedUser.id);
    expect(result.listing_id).toEqual(testListing.id);
    expect(result.reason).toEqual('Multiple violations');
  });

  it('should save report to database', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      reported_user_id: testReportedUser.id,
      reason: 'Test report',
      description: 'This is a test report'
    };

    const result = await createReport(input);

    // Query the database to verify the report was saved
    const reports = await db.select()
      .from(reportsTable)
      .where(eq(reportsTable.id, result.id))
      .execute();

    expect(reports).toHaveLength(1);
    expect(reports[0].reporter_id).toEqual(testReporter.id);
    expect(reports[0].reported_user_id).toEqual(testReportedUser.id);
    expect(reports[0].reason).toEqual('Test report');
    expect(reports[0].status).toEqual('pending');
  });

  it('should create audit log entry for listing report', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      listing_id: testListing.id,
      reason: 'Audit test',
      description: 'Testing audit log creation'
    };

    const result = await createReport(input);

    // Check that audit log was created
    const auditLogs = await db.select()
      .from(auditLogsTable)
      .where(eq(auditLogsTable.entity_id, result.id))
      .execute();

    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].user_id).toEqual(testReporter.id);
    expect(auditLogs[0].action).toEqual('create_report');
    expect(auditLogs[0].entity_type).toEqual('report');
    expect(auditLogs[0].entity_id).toEqual(result.id);
    expect(auditLogs[0].details).toEqual({
      listing_id: testListing.id,
      reason: 'Audit test'
    });
  });

  it('should create audit log entry for user report', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      reported_user_id: testReportedUser.id,
      reason: 'User audit test',
      description: 'Testing audit log creation for user report'
    };

    const result = await createReport(input);

    // Check that audit log was created
    const auditLogs = await db.select()
      .from(auditLogsTable)
      .where(eq(auditLogsTable.entity_id, result.id))
      .execute();

    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].details).toEqual({
      reported_user_id: testReportedUser.id,
      reason: 'User audit test'
    });
  });

  it('should create audit log entry with both user and listing', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      reported_user_id: testReportedUser.id,
      listing_id: testListing.id,
      reason: 'Combined audit test',
      description: 'Testing audit log creation with both targets'
    };

    const result = await createReport(input);

    // Check that audit log was created
    const auditLogs = await db.select()
      .from(auditLogsTable)
      .where(eq(auditLogsTable.entity_id, result.id))
      .execute();

    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].details).toEqual({
      reported_user_id: testReportedUser.id,
      listing_id: testListing.id,
      reason: 'Combined audit test'
    });
  });

  it('should throw error when neither user nor listing is provided', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      reason: 'Invalid report',
      description: 'This report has no target'
    };

    await expect(createReport(input)).rejects.toThrow(/either reported_user_id or listing_id must be provided/i);
  });

  it('should throw error when reporter does not exist', async () => {
    const input: CreateReportInput = {
      reporter_id: 99999, // Non-existent ID
      reported_user_id: testReportedUser.id,
      reason: 'Test report',
      description: 'Testing with invalid reporter'
    };

    await expect(createReport(input)).rejects.toThrow(/reporter not found/i);
  });

  it('should throw error when reported user does not exist', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      reported_user_id: 99999, // Non-existent ID
      reason: 'Test report',
      description: 'Testing with invalid reported user'
    };

    await expect(createReport(input)).rejects.toThrow(/reported user not found/i);
  });

  it('should throw error when listing does not exist', async () => {
    const input: CreateReportInput = {
      reporter_id: testReporter.id,
      listing_id: 99999, // Non-existent ID
      reason: 'Test report',
      description: 'Testing with invalid listing'
    };

    await expect(createReport(input)).rejects.toThrow(/listing not found/i);
  });

  it('should handle optional fields correctly', async () => {
    // Test with minimal required fields for user report
    const userReportInput: CreateReportInput = {
      reporter_id: testReporter.id,
      reported_user_id: testReportedUser.id,
      reason: 'Minimal user report',
      description: 'Testing minimal fields'
    };

    const userReport = await createReport(userReportInput);
    expect(userReport.listing_id).toBeNull();
    expect(userReport.reported_user_id).toEqual(testReportedUser.id);

    // Test with minimal required fields for listing report
    const listingReportInput: CreateReportInput = {
      reporter_id: testReporter.id,
      listing_id: testListing.id,
      reason: 'Minimal listing report',
      description: 'Testing minimal fields'
    };

    const listingReport = await createReport(listingReportInput);
    expect(listingReport.reported_user_id).toBeNull();
    expect(listingReport.listing_id).toEqual(testListing.id);
  });
});