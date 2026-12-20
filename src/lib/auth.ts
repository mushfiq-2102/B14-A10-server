import 'dotenv/config';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from '@better-auth/mongo-adapter';
import { client, db } from '../config/db.ts';

const trustedOrigins = (
  process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? 'http://localhost:3000'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const auth = betterAuth({
  appName: 'Blood Donation',
  baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
  // Atlas is a replica set, so passing `client` enables transactions.
  database: mongodbAdapter(db, { client }),
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      role: {
        type: ['DONOR', 'VOLUNTEER', 'ADMIN'],
        required: true,
        defaultValue: 'DONOR',
        // Roles are server-owned: clients cannot submit or change this field.
        input: false,
      },
      status: {
        type: ['active', 'blocked'],
        required: true,
        defaultValue: 'active',
        // Only an Admin can block or unblock an account.
        input: false,
      },
      bloodGroup: { type: 'string', required: true },
      district: { type: 'string', required: true },
      upazila: { type: 'string', required: true },
    },
  },
});
