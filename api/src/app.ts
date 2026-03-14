import "./config/env.js";
import cors from "cors";
import express from "express";
import { corsOptions } from "./config/cors.js";
import routes from "./routes/index.js";

export const app = express();

// Browsers must come from an allowed origin, but API tools without Origin stay usable.
app.use(cors(corsOptions));
app.use(express.json());
app.use(routes);

app.use((err: any, req: any, res: any, next: any) => {
  // Default error message for invalid JSON payloads.
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({
      message: "Invalid JSON payload",
    });
  }

  next();
});

app.get("/health", (_req, res) => {
  res.send("OK");
});
