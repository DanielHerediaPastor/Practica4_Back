import { Db, MongoClient } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

let client: MongoClient;
let dB: Db;

const dbName = "Vicio"; 

export const connectToMongoDB = async () => {
  try {
    const mongoUrl = `mongodb+srv://${process.env.MONGO_USER}:${process.env.MONGO_PASSWORD}@${process.env.CLUSTER}.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

    client = new MongoClient(mongoUrl);
    await client.connect();

    dB = client.db(dbName);
    console.log("Estás conectadísima al mondongo, cosa guapa!");
  } catch (err) {
    console.log("Error del mondongo baby: ", err);
  }
};

export const getDB = () => dB;

export const closeMongoDB = async () => {
  try {
    client && (await client.close());
  } catch (err) {
    console.log("Error cerrando el mondongo baby:", err);
  }
};
