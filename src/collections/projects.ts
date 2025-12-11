import { getDB } from "../db/mongo";
import { ObjectId } from "mongodb";

const COLLECTION = "Projects";

export const createProject = async (data: any, ownerId: string) => {
  const db = getDB();
  
  const result = await db.collection(COLLECTION).insertOne({
    ...data,
    owner: ownerId,
    members: [],
  });

  return result.insertedId.toString();
};

export const findProjectById = (id: string) => {
  const db = getDB();
  return db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
};

export const findProjectsOfUser = (userId: string) => {
  const db = getDB();
  return db.collection(COLLECTION).find({
    $or: [{ owner: userId }, { members: userId }]
  }).toArray();
};

export const addMemberToProject = (projectId: string, userId: string) => {
  const db = getDB();
  return db.collection(COLLECTION).updateOne(
    { _id: new ObjectId(projectId) },
    { $addToSet: { members: userId } }
  );
};
