import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import schemas
import {
  createUserInputSchema,
  createMedicationListingInputSchema,
  createMedicationRequestInputSchema,
  createMessageInputSchema,
  verifyMedicationInputSchema,
  updateRequestStatusInputSchema,
  searchMedicationsInputSchema,
  createReportInputSchema
} from './schema';

// Import handlers
import { createUser } from './handlers/create_user';
import { getUser } from './handlers/get_user';
import { createMedicationListing } from './handlers/create_medication_listing';
import { getMedicationListings } from './handlers/get_medication_listings';
import { searchMedications } from './handlers/search_medications';
import { verifyMedication } from './handlers/verify_medication';
import { createMedicationRequest } from './handlers/create_medication_request';
import { getMedicationRequests } from './handlers/get_medication_requests';
import { updateRequestStatus } from './handlers/update_request_status';
import { createMessage } from './handlers/create_message';
import { getMessages } from './handlers/get_messages';
import { getPendingVerifications } from './handlers/get_pending_verifications';
import { createReport } from './handlers/create_report';
import { getUserListings } from './handlers/get_user_listings';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // User management
  createUser: publicProcedure
    .input(createUserInputSchema)
    .mutation(({ input }) => createUser(input)),

  getUser: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUser(input.userId)),

  // Medication listings
  createMedicationListing: publicProcedure
    .input(createMedicationListingInputSchema)
    .mutation(({ input }) => createMedicationListing(input)),

  getMedicationListings: publicProcedure
    .query(() => getMedicationListings()),

  getUserListings: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getUserListings(input.userId)),

  searchMedications: publicProcedure
    .input(searchMedicationsInputSchema)
    .query(({ input }) => searchMedications(input)),

  // Medication verification (for pharmacists)
  getPendingVerifications: publicProcedure
    .query(() => getPendingVerifications()),

  verifyMedication: publicProcedure
    .input(verifyMedicationInputSchema)
    .mutation(({ input }) => verifyMedication(input)),

  // Medication requests
  createMedicationRequest: publicProcedure
    .input(createMedicationRequestInputSchema)
    .mutation(({ input }) => createMedicationRequest(input)),

  getMedicationRequests: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(({ input }) => getMedicationRequests(input.userId)),

  updateRequestStatus: publicProcedure
    .input(updateRequestStatusInputSchema)
    .mutation(({ input }) => updateRequestStatus(input)),

  // Messaging
  createMessage: publicProcedure
    .input(createMessageInputSchema)
    .mutation(({ input }) => createMessage(input)),

  getMessages: publicProcedure
    .input(z.object({ requestId: z.number(), userId: z.number() }))
    .query(({ input }) => getMessages(input.requestId, input.userId)),

  // Reporting
  createReport: publicProcedure
    .input(createReportInputSchema)
    .mutation(({ input }) => createReport(input)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`MedBridge TRPC server listening at port: ${port}`);
}

start();