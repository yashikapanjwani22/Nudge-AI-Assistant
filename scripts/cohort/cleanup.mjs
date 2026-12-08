/**
 * Deletes every SYNTHETIC cohort account (profile flagged is_synthetic AND auth
 * app_metadata.cohort = 'synthetic') with the same code as "Delete my account":
 * auth user, rows, stored PDFs and the Mixpanel profile.
 *
 *   npm run cohort:cleanup
 */
import { deleteCohort } from './lib.mjs';

const n = await deleteCohort();
console.info(`Deleted ${n} synthetic account${n === 1 ? '' : 's'}.`);
