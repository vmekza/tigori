import mongoose from 'mongoose';
import { Team } from '../models/Team';

export async function connectDb() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is missing in .env');

  await mongoose.connect(uri);
  console.log('Mongo connected');
  await Team.syncIndexes();
  console.log('Indexes synced');
}
