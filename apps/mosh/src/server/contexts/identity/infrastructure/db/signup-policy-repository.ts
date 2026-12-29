import { eq } from 'drizzle-orm';
import type { Database } from '@/server/kernel/infrastructure/db/client';
import type { SignupPolicy, SignupPolicyRepository } from '../../application/ports';
import { signupPolicy } from './schema';
export function createSignupPolicyRepository(db: Database): SignupPolicyRepository {
  return {
    async get(): Promise<SignupPolicy> {
      const [row] = await db.select().from(signupPolicy);
      if (!row) throw new Error('Run the database migrations to initialize the signup policy.');
      return { emailSignupEnabled: row.emailSignupEnabled, updatedAt: row.updatedAt };
    },
    async set(emailSignupEnabled: boolean): Promise<SignupPolicy> {
      const [row] = await db
        .update(signupPolicy)
        .set({ emailSignupEnabled })
        .where(eq(signupPolicy.id, true))
        .returning();
      if (!row) throw new Error('Run the database migrations to initialize the signup policy.');
      return { emailSignupEnabled: row.emailSignupEnabled, updatedAt: row.updatedAt };
    },
  };
}
