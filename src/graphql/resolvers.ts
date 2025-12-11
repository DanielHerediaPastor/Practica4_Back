import { IResolvers } from "@graphql-tools/utils";
import { ObjectId } from "mongodb";
import { getDB } from "../db/mongo";
import { signToken } from "../auth";

export const resolvers: IResolvers = {
  Query: {
    users: async () => {
      const db = getDB();
      return db.collection("Users").find().toArray();
    },

    myProjects: async (_, __, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();
      const userId = new ObjectId(user._id);

      return db.collection("Projects")
        .find({
          $or: [
            { owner: userId },
            { members: userId }
          ]
        })
        .toArray();
    },

    projectDetails: async (_, { projectId }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();
      const project = await db.collection("Projects").findOne({
        _id: new ObjectId(projectId)
      });

      if (!project) throw new Error("Proyecto no encontrado");

      const userId = user._id.toString();
      const isMember =
        project.owner.toString() === userId ||
        (project.members ?? []).some((m: any) => m.toString() === userId);

      if (!isMember) throw new Error("No perteneces al proyecto");

      return project;
    }
  },

  Project: {
    members: async (parent) => {
      const db = getDB();
      const ids = parent.members ?? [];
      if (ids.length === 0) return [];

      const objIds = ids.map((id: any) => new ObjectId(id));

      return db.collection("Users")
        .find({ _id: { $in: objIds } })
        .toArray();
    },

    tasks: async (parent) => {
      const db = getDB();
      return db.collection("Tasks")
        .find({ projectId: parent._id })
        .toArray();
    }
  },

  Task: {
    assignedTo: async (parent) => {
      if (!parent.assignedTo) return null;

      const db = getDB();
      return db.collection("Users")
        .findOne({ _id: new ObjectId(parent.assignedTo) });
    }
  },

  Mutation: {
    register: async (_, { input }) => {
      const db = getDB();

      const exists = await db.collection("Users").findOne({
        $or: [{ email: input.email }, { username: input.username }]
      });

      if (exists) throw new Error("El usuario ya existe");

      const result = await db.collection("Users").insertOne({
        ...input,
        createdAt: new Date()
      });

      return { token: signToken(result.insertedId.toString()) };
    },

    login: async (_, { input }) => {
      const db = getDB();

      const user = await db.collection("Users").findOne({
        email: input.email
      });

      if (!user) throw new Error("Credenciales inválidas");
      if (user.password !== input.password)
        throw new Error("Credenciales inválidas");

      return { token: signToken(user._id.toString()) };
    },

    createProject: async (_, { input }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();
      const result = await db.collection("Projects").insertOne({
        ...input,
        owner: new ObjectId(user._id),
        members: []
      });

      return db.collection("Projects").findOne({
        _id: result.insertedId
      });
    },

    updateProject: async (_, { id, input }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();

      const project = await db.collection("Projects").findOne({
        _id: new ObjectId(id)
      });

      if (!project) throw new Error("Proyecto no existe");
      if (project.owner.toString() !== user._id)
        throw new Error("No autorizado");

      const result = await db.collection("Projects").findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: input },
        { returnDocument: "after" }
      );

      if (!result?.value) throw new Error("No se pudo actualizar");
      return result.value;
    },

    addMember: async (_, { projectId, userId }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();

      const project = await db.collection("Projects").findOne({
        _id: new ObjectId(projectId)
      });

      if (!project) throw new Error("Proyecto no existe");
      if (project.owner.toString() !== user._id)
        throw new Error("No autorizado");

      await db.collection("Projects").updateOne(
        { _id: new ObjectId(projectId) },
        { $addToSet: { members: new ObjectId(userId) } }
      );

      return db.collection("Projects").findOne({
        _id: new ObjectId(projectId)
      });
    },

    createTask: async (_, { projectId, input }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();

      const project = await db.collection("Projects").findOne({
        _id: new ObjectId(projectId)
      });

      if (!project) throw new Error("Proyecto no existe");

      const members = project.members ?? [];
      const userId = user._id.toString();

      const isAllowed =
        project.owner.toString() === userId ||
        members.some((m: any) => m.toString() === userId);

      if (!isAllowed) throw new Error("No autorizado");

      const result = await db.collection("Tasks").insertOne({
        ...input,
        status: "PENDING",
        projectId: new ObjectId(projectId)
      });

      return db.collection("Tasks").findOne({
        _id: result.insertedId
      });
    },

    updateTaskStatus: async (_, { taskId, status }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();

      const result = await db.collection("Tasks").findOneAndUpdate(
        { _id: new ObjectId(taskId) },
        { $set: { status } },
        { returnDocument: "after" }
      );

      if (!result?.value) throw new Error("Tarea no encontrada");
      return result.value;
    },

    deleteProject: async (_, { id }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();

      const project = await db.collection("Projects").findOne({
        _id: new ObjectId(id)
      });

      if (!project) throw new Error("Proyecto no encontrado");
      if (project.owner.toString() !== user._id)
        throw new Error("No autorizado");

      await db.collection("Tasks").deleteMany({
        projectId: new ObjectId(id)
      });

      await db.collection("Projects").deleteOne({
        _id: new ObjectId(id)
      });

      return true;
    }
  }
};
