import 'server-only';
import mongoose, { type Mongoose } from 'mongoose';
import { getServerEnv } from '@/lib/config/env';

export type DatabaseStatus =
  | { state: 'not-configured' }
  | { state: 'connected'; databaseName: string }
  | { state: 'unavailable' };

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super('MongoDB is not configured. Set MONGODB_URI (see docs/MONGODB_SETUP.md).');
    this.name = 'DatabaseNotConfiguredError';
  }
}

export class DatabaseUnavailableError extends Error {
  constructor() {
    super('MongoDB is temporarily unavailable. Check Atlas Network Access and cluster status.');
    this.name = 'DatabaseUnavailableError';
  }
}

type ConnectionCache = {
  connection: Mongoose | null;
  pending: Promise<Mongoose> | null;
};

// Survives Next.js hot reloads in development and reuses connections across warm serverless invocations.
const globalWithCache = globalThis as typeof globalThis & { wellnestMongoose?: ConnectionCache };
const cache: ConnectionCache = (globalWithCache.wellnestMongoose ??= { connection: null, pending: null });

export async function connectToDatabase(): Promise<Mongoose> {
  if (cache.connection) return cache.connection;

  const { MONGODB_URI: uri, MONGODB_DB_NAME: dbName } = getServerEnv();
  if (!uri) throw new DatabaseNotConfiguredError();

  cache.pending ??= mongoose
    .connect(uri, {
      dbName,
      appName: 'wellnest',
      bufferCommands: false,
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 5000,
    })
    .then((instance) => {
      cache.connection = instance;
      return instance;
    })
    .catch((error: unknown) => {
      cache.pending = null;
      if (
        error instanceof Error &&
        ['MongoServerSelectionError', 'MongooseServerSelectionError'].includes(error.name)
      ) {
        throw new DatabaseUnavailableError();
      }
      throw error;
    });

  return cache.pending;
}

/**
 * Reports connection state for the UI without exposing the URI or driver error details.
 * Details are logged by error name only.
 */
export async function getDatabaseStatus(): Promise<DatabaseStatus> {
  if (getServerEnv().MONGODB_URI === undefined) return { state: 'not-configured' };

  try {
    const instance = await connectToDatabase();
    return { state: 'connected', databaseName: instance.connection.name };
  } catch (error) {
    console.error('[WellNest] MongoDB connection failed:', error instanceof Error ? error.name : 'unknown error');
    return { state: 'unavailable' };
  }
}
