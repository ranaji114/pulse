import { MongoClient, Db } from 'mongodb';

const options = {};

let clientPromise: Promise<MongoClient> | null = null;

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('Invalid/Missing environment variable: "MONGODB_URI"');
  }

  return uri;
}

// Connect only when a database call is made. Importing this module (for
// example during `next build`) must not throw or open a connection.
function getClientPromise(): Promise<MongoClient> {
  if (clientPromise) {
    return clientPromise;
  }

  const uri = getMongoUri();

  if (process.env.NODE_ENV === 'development') {
    // In development mode, use a global variable so that the value
    // is preserved across module reloads caused by HMR (Hot Module Replacement).
    const globalWithMongo = global as typeof globalThis & {
      _mongoClientPromise?: Promise<MongoClient>;
    };

    if (!globalWithMongo._mongoClientPromise) {
      globalWithMongo._mongoClientPromise = new MongoClient(uri, options).connect();
    }
    clientPromise = globalWithMongo._mongoClientPromise;
  } else {
    // In production mode, it's best to not use a global variable.
    clientPromise = new MongoClient(uri, options).connect();
  }

  return clientPromise;
}

let indexesReady: Promise<void> | null = null;

// Create the indexes the feed, reels and chat queries need. Runs once per
// process. Without these, every query scans the whole collection.
async function ensureIndexes(db: Db): Promise<void> {
  try {
    await Promise.all([
      db.collection('posts').createIndex({ userId: 1, createdAt: -1 }),
      db.collection('posts').createIndex({ createdAt: -1 }),
      db.collection('reels').createIndex({ userId: 1, createdAt: -1 }),
      db.collection('reels').createIndex({ createdAt: -1 }),
      db.collection('messages').createIndex({ conversationId: 1, createdAt: -1 }),
      db.collection('users').createIndex({ username: 1 }),
    ]);
  } catch (error) {
    // Index creation must never break a request.
    console.error('Error creating MongoDB indexes:', error);
  }
}

export async function getDatabase(): Promise<Db> {
  const client = await getClientPromise();
  const db = client.db('instagramclone');

  if (!indexesReady) {
    indexesReady = ensureIndexes(db);
  }
  await indexesReady;

  return db;
}
