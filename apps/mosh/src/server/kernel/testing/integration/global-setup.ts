import { migrateDatabase } from '../../infrastructure/db/migrate';
import { TEST_DATABASE_URL } from './database';
export default async function setup() {
  await migrateDatabase(TEST_DATABASE_URL);
}
