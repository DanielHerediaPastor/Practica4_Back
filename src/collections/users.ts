import { getDB } from "../db/mongo";
import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";

const COLLECTION = "Users";

export const createUser = async (username: string, email: string, password: string) => {
  const db = getDB();
  const hashed = await bcrypt.hash(password, 10);

  const result = await db.collection(COLLECTION).insertOne({
    username,
    email,
    password: hashed,
    createdAt: new Date().toISOString(),
  });

  return result.insertedId.toString();
};

export const validateUser = async (email: string, password: string) => {
  const db = getDB();
  const user = await db.collection(COLLECTION).findOne({ email });
  if (!user) return null;

  const ok = await bcrypt.compare(password, user.password);
  return ok ? user : null;
};

export const findUserById = (id: string) => {
  const db = getDB();
  return db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
};

export const getAllUsers = () => {
  const db = getDB();
  return db.collection(COLLECTION).find().toArray();
};
