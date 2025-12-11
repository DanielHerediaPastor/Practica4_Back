import { ApolloServer } from "apollo-server";
import { connectToMongoDB } from "./db/mongo";
import { typeDefs } from "./graphql/schema";
import { resolvers } from "./graphql/resolvers";
import { getUserFromToken } from "./auth";

const start = async () => {
  await connectToMongoDB();

  const server = new ApolloServer({
    typeDefs,
    resolvers,
    context: async ({ req }) => {
      const token = req.headers.authorization || "";
      const user = await getUserFromToken(token.replace("Bearer ", ""));
      return { user };
    }
  });

  await server.listen({ port: process.env.PORT || 4000 });
  console.log("GQL sirviendo y de to");
};

start();
