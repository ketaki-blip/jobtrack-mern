/**
 * Starts a throwaway MongoDB on port 27017 for local development when
 * MongoDB isn't installed. Data is lost when this process stops.
 *   npm run db:memory   (then, in another terminal)   npm run dev
 */
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create({ instance: { port: 27017 } });
console.log(`In-memory MongoDB running at ${mongo.getUri()}`);
console.log('Press Ctrl+C to stop (all data will be discarded).');

const stop = async () => {
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
