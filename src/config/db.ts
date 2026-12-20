import { MongoClient } from 'mongodb';
import 'dotenv/config';

// Credentials and host come from environment variables only. `DB_URI`
// (optional) overrides the Atlas connection string, e.g. for a local MongoDB.
const uri =
  process.env.DB_URI ??
  `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@${process.env.DB_HOST}/`;

export const client = new MongoClient(uri);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log('You successfully connected to MongoDB!');
    return client;
  } catch (err) {
    console.error('Failed to connect to MongoDB');
    console.dir(err);
    throw err;
  }
}

export const db = client.db(process.env.DB_NAME ?? 'bloodDonationDB');

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}
