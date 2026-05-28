import { MongoClient } from 'mongodb';

async function main(): Promise<void> {
  const client = new MongoClient('mongodb://localhost:27017/?directConnection=true');
  await client.connect();
  const admin = client.db('admin');
  try {
    const status = await admin.command({ replSetGetStatus: 1 });
    console.log('Replica set already initialized:', status.set);
  } catch {
    await admin.command({
      replSetInitiate: {
        _id: 'rs0',
        members: [{ _id: 0, host: 'localhost:27017' }],
      },
    });
    console.log('Replica set rs0 initiated');
    await new Promise((r) => setTimeout(r, 3000));
  }
  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
