import { loadEnv } from "./config/env.js";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { corsOptions } from "./config/cors.js";
import routes from "./routes/index.js";

loadEnv();

export const app = express();

if (process.env.TRUST_PROXY?.toLowerCase() === "true") {
  app.set("trust proxy", true);
}

// Browsers must come from an allowed origin, but API tools without Origin stay usable.
app.use(cors(corsOptions));
app.use(
  helmet({
    crossOriginResourcePolicy: false,
  }),
);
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
