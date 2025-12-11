import { IResolvers } from "@graphql-tools/utils";
import { ObjectId } from "mongodb";
import { getDB } from "../db/mongo";
import { signToken } from "../auth";
import bcrypt from "bcryptjs";

export const resolvers: IResolvers = {
  Query: {
    users: async (_, __, { user }) => {
      if (!user) throw new Error("No estás autenticado");
      const db = getDB();
      return db.collection("Users").find().toArray();
    },

    myProjects: async (_, __, { user }) => {
      if (!user) throw new Error("No estás autenticado");
      const db = getDB();
      const miId = new ObjectId(user._id);

      return db.collection("Projects").find({
        $or: [{ owner: miId }, { members: miId }]
      }).toArray();
    },

    projectDetails: async (_, { projectId }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();
      const proyecto = await db.collection("Projects").findOne({
        _id: new ObjectId(projectId)
      });

      if (!proyecto) throw new Error("Proyecto no encontrado");

      const miId = user._id.toString();
      const soyMiembro =
        proyecto.owner.toString() === miId ||
        (proyecto.members ?? []).some((m: any) => m.toString() === miId);

      if (!soyMiembro) throw new Error("No perteneces al proyecto");

      return proyecto;
    }
  },

  Mutation: {
    register: async (_, { input }) => {
      const db = getDB();

      const yaExiste = await db.collection("Users").findOne({
        $or: [{ email: input.email }, { username: input.username }]
      });
      if (yaExiste) throw new Error("El usuario ya existe");

      const passEncriptao = await bcrypt.hash(input.password, 10);

      const nuevo = await db.collection("Users").insertOne({
        username: input.username,
        email: input.email,
        password: passEncriptao,
        createdAt: new Date()
      });

      return { token: signToken(nuevo.insertedId.toString()) };
    },

    login: async (_, { input }) => {
      const db = getDB();

      const user = await db.collection("Users").findOne({
        email: input.email
      });

      if (!user) throw new Error("Credenciales inválidas");

      const ok = await bcrypt.compare(input.password, user.password);
      if (!ok) throw new Error("Credenciales inválidas");

      return { token: signToken(user._id.toString()) };
    },

    createProject: async (_, { input }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();

      const nuevoProyecto = await db.collection("Projects").insertOne({
        name: input.name,
        description: input.description ?? "",
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        owner: new ObjectId(user._id),
        members: []
      });

      return db.collection("Projects").findOne({
        _id: nuevoProyecto.insertedId
      });
    },

    updateProject: async (_, { id, input }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();
      const proyecto = await db.collection("Projects").findOne({
        _id: new ObjectId(id)
      });

      if (!proyecto) throw new Error("Proyecto no existe");
      if (proyecto.owner.toString() !== user._id)
        throw new Error("No autorizado");

      const actualizado = await db.collection("Projects").findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: input },
        { returnDocument: "after" }
      );

      if (!actualizado?.value)
        throw new Error("No se pudo actualizar");

      return actualizado.value;
    },

    addMember: async (_, { projectId, userId }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();
      const proyecto = await db.collection("Projects").findOne({
        _id: new ObjectId(projectId)
      });

      if (!proyecto) throw new Error("Proyecto no existe");
      if (proyecto.owner.toString() !== user._id)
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
      const proyecto = await db.collection("Projects").findOne({
        _id: new ObjectId(projectId)
      });

      if (!proyecto) throw new Error("Proyecto no existe");

      const miId = user._id.toString();
      const autorizado =
        proyecto.owner.toString() === miId ||
        proyecto.members?.some((m: any) => m.toString() === miId);

      if (!autorizado) throw new Error("No autorizado");

      const nuevaTask = await db.collection("Tasks").insertOne({
        title: input.title,
        priority: input.priority,
        dueDate: new Date(input.dueDate),
        assignedTo: input.assignedTo ? new ObjectId(input.assignedTo) : null,
        status: "PENDING",
        projectId: new ObjectId(projectId)
      });

      return db.collection("Tasks").findOne({
        _id: nuevaTask.insertedId
      });
    },

    updateTaskStatus: async (_, { taskId, status }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();

      const actualizado = await db.collection("Tasks").findOneAndUpdate(
        { _id: new ObjectId(taskId) },
        { $set: { status } },
        { returnDocument: "after" }
      );

      if (!actualizado?.value)
        throw new Error("Tarea no encontrada");

      return actualizado.value;
    },

    deleteProject: async (_, { id }, { user }) => {
      if (!user) throw new Error("No estás autenticado");

      const db = getDB();

      const proyecto = await db.collection("Projects").findOne({
        _id: new ObjectId(id)
      });

      if (!proyecto) throw new Error("Proyecto no encontrado");
      if (proyecto.owner.toString() !== user._id)
        throw new Error("No autorizado");

      await db.collection("Tasks").deleteMany({
        projectId: new ObjectId(id)
      });

      const borrado = await db.collection("Projects").deleteOne({
        _id: new ObjectId(id)
      });

      if (borrado.deletedCount === 0)
        throw new Error("No se pudo eliminar");

      return true;
    }
  },

  Project: {
    owner: async (parent) => {
      const db = getDB();
      return db.collection("Users").findOne({
        _id: new ObjectId(parent.owner)
      });
    },

    members: async (parent) => {
      const db = getDB();
      if (!parent.members?.length) return [];

      return db.collection("Users").find({
        _id: { $in: parent.members.map((id: any) => new ObjectId(id)) }
      }).toArray();
    },

    tasks: async (parent) => {
      const db = getDB();
      return db.collection("Tasks").find({
        projectId: new ObjectId(parent._id)
      }).toArray();
    }
  },

  Task: {
    assignedTo: async (parent) => {
      if (!parent.assignedTo) return null;

      const db = getDB();
      return db.collection("Users").findOne({
        _id: new ObjectId(parent.assignedTo)
      });
    }
  }
};
