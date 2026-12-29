import { eq } from 'drizzle-orm';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { DisposableDomainsRepository } from '../../application/ports';
import { disposableEmailDomains } from './schema';
export function createDisposableDomainsRepository(db: Database): DisposableDomainsRepository {
  return {
    async isBlocked(domainHash: string) {
      const [row] = await db
        .select({ domainHash: disposableEmailDomains.domainHash })
        .from(disposableEmailDomains)
        .where(eq(disposableEmailDomains.domainHash, domainHash));
      return row !== undefined;
    },
  };
}
