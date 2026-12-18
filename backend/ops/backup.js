import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Trip } from '../models/Trip.js';
import { Chat } from '../models/Chat.js';
import { Destination } from '../models/Destination.js';
import { Itinerary } from '../models/Itinerary.js';

const models = [User, Trip, Chat, Destination, Itinerary];
const { EJSON } = mongoose.mongo.BSON;
const header = Buffer.from('TRIPPILOT1');
const maxBytes = 64 * 1024 * 1024;
const name = model => model.collection.name;

// Small, offline logical snapshots. Pause writes while collecting related collections.
export async function snapshot(db, key) {
  const data = {};
  let bytes = 0;
  for (const model of models) {
    const rows = data[name(model)] = [];
    for await (const row of db.collection(name(model)).find({})) {
      const line = EJSON.stringify(row, { relaxed: false });
      bytes += Buffer.byteLength(line);
      if (bytes > maxBytes) throw new Error('Use a managed database snapshot for larger datasets.');
      rows.push(line);
    }
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(header);
  const payload = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
  return Buffer.concat([header, iv, cipher.getAuthTag(), payload]);
}

export async function restore(db, key, buffer) {
  if (!buffer.subarray(0, header.length).equals(header)) throw new Error('Invalid archive.');
  const data = buffer.subarray(header.length);
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  decipher.setAAD(header);
  decipher.setAuthTag(data.subarray(12, 28));
  const collections = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString());
  if (await db.listCollections().hasNext()) throw new Error('Choose an empty recovery database.');
  const counts = {};
  for (const model of models) {
    const collection = await db.createCollection(name(model));
    for (const [fields, options] of model.schema.indexes()) await collection.createIndex(fields, options);
    const rows = collections[name(model)].map(line => EJSON.parse(line));
    if (model === User) for (const user of rows) {
      for (const field of ['resetHash', 'resetUntil', 'verifyHash', 'verifyUntil']) delete user[field];
      user.sessionVersion = (user.sessionVersion ?? 0) + 1;
    }
    if (rows.length) await collection.insertMany(rows);
    counts[name(model)] = await collection.countDocuments();
    if (counts[name(model)] !== rows.length) throw new Error('Restore count mismatch.');
  }
  return counts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [action, file] = process.argv.slice(2);
  const uri = action === 'backup' ? process.env.MONGODB_URI : process.env.RESTORE_MONGODB_URI;
  const hex = process.env.BACKUP_KEY ?? '';
  if (!['backup','restore'].includes(action) || !file || !uri || !/^[a-f0-9]{64}$/i.test(hex) ||
      !new URL(uri).pathname.slice(1) || (action === 'restore' && uri === process.env.MONGODB_URI)) {
    throw new Error('Provide backup or restore, an archive path, a dedicated database URI and a 32-byte hex BACKUP_KEY.');
  }
  const client = new mongoose.mongo.MongoClient(uri);
  const key = Buffer.from(hex, 'hex');
  try {
    await client.connect();
    if (action === 'backup') {
      await writeFile(file, await snapshot(client.db(), key), { flag: 'wx', mode: 0o600 });
      console.log('Encrypted archive created.');
    } else console.log('Restored document counts', await restore(client.db(), key, await readFile(file)));
  } catch {
    console.error('Database operation failed. Check credentials, archive, permissions and empty recovery target.');
    process.exitCode = 1;
  } finally { await client.close(); }
}
