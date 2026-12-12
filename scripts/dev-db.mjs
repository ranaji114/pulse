// Local test database. Keeps an in-memory MongoDB on 127.0.0.1:27017.
// Data is lost when this process stops. Use Atlas for real data.
import { MongoMemoryServer } from "mongodb-memory-server";

const port = Number(process.env.LOCAL_DB_PORT || 27017);

const mongod = await MongoMemoryServer.create({
  instance: { port, dbName: "instagramclone" },
});

console.log("LOCAL_DB_URI=" + mongod.getUri("instagramclone"));
console.log("Local database ready. Press Ctrl+C to stop.");

const stop = async () => {
  await mongod.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
