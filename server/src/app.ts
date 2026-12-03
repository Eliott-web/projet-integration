import "dotenv/config";
import cors from "cors";
import express from "express";
import routes from "./routes/routes.js";

const clientOrigins = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173,http://127.0.0.1:5173")
  .split(",")
  .map((origin) => origin.trim());

const app = express();
app.use(cors({ origin: clientOrigins }));
app.use(express.json());
app.use(routes);

export default app;
