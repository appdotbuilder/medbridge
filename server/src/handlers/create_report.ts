import { db } from '../db';
import { reportsTable, auditLogsTable, usersTable, medicationListingsTable } from '../db/schema';
import { type CreateReportInput, type Report } from '../schema';
import { eq } from 'drizzle-orm';

export const createReport = async (input: CreateReportInput): Promise<Report> => {
  try {
    // Validate that at least one target is provided
    if (!input.reported_user_id && !input.listing_id) {
      throw new Error('Either reported_user_id or listing_id must be provided');
    }

    // Validate reporter exists
    const reporter = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.reporter_id))
      .execute();

    if (reporter.length === 0) {
      throw new Error('Reporter not found');
    }

    // Validate reported user exists if provided
    if (input.reported_user_id) {
      const reportedUser = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, input.reported_user_id))
        .execute();

      if (reportedUser.length === 0) {
        throw new Error('Reported user not found');
      }
    }

    // Validate listing exists if provided
    if (input.listing_id) {
      const listing = await db.select()
        .from(medicationListingsTable)
        .where(eq(medicationListingsTable.id, input.listing_id))
        .execute();

      if (listing.length === 0) {
        throw new Error('Listing not found');
      }
    }

    // Create the report
    const result = await db.insert(reportsTable)
      .values({
        reporter_id: input.reporter_id,
        reported_user_id: input.reported_user_id || null,
        listing_id: input.listing_id || null,
        reason: input.reason,
        description: input.description,
        status: 'pending'
      })
      .returning()
      .execute();

    const report = result[0];

    // Create audit log entry
    const auditDetails: Record<string, any> = {
      reason: input.reason
    };
    
    if (input.reported_user_id) {
      auditDetails['reported_user_id'] = input.reported_user_id;
    }
    
    if (input.listing_id) {
      auditDetails['listing_id'] = input.listing_id;
    }

    await db.insert(auditLogsTable)
      .values({
        user_id: input.reporter_id,
        action: 'create_report',
        entity_type: 'report',
        entity_id: report.id,
        details: auditDetails
      })
      .execute();

    return report;
  } catch (error) {
    console.error('Report creation failed:', error);
    throw error;
  }
};