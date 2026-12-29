import { toDbTransaction, type Database } from '@/server/kernel/infrastructure/db/client';
import type { RemovalRequestsRepository } from '../../application/ports';
import { removalRequests } from './schema';
export function createRemovalRequestsRepository(_db: Database): RemovalRequestsRepository {
  return {
    async insert(tx, request) {
      await toDbTransaction(tx)
        .insert(removalRequests)
        .values({
          id: request.id,
          reason: request.reason,
          relationship: request.relationship,
          requesterName: request.requesterName,
          requesterEmail: request.requesterEmail,
          contentLocations: [...request.contentLocations],
          description: request.description,
          accountHint: request.accountHint,
          signature: request.signature,
          status: request.status,
          createdAt: request.createdAt,
        });
    },
  };
}
