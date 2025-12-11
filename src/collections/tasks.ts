import { getDB } from "../db/mongo";
import { ObjectId } from "mongodb";

const COLLECTION = "Tasks";

export const createTask = async (projectId: string, data: any) => {
  const db = getDB();

  const result = await db.collection(COLLECTION).insertOne({
    projectId,
    ...data,
    status: "PENDING",
  });

  return result.insertedId.toString();
};

export const getTasksByProject = (projectId: string) => {
  const db = getDB();
  return db.collection(COLLECTION).find({ projectId }).toArray();
};

export const updateTaskStatus = (taskId: string, status: string) => {
  const db = getDB();
  return db.collection(COLLECTION).findOneAndUpdate(
    { _id: new ObjectId(taskId) },
    { $set: { status } },
    { returnDocument: "after" }
  );
};
