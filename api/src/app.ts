import { loadEnv } from "./config/env.js";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { corsOptions } from "./config/cors.js";
import routes from "./routes/index.js";
import { requestContextMiddleware } from "./middlewares/requestContextMiddleware.js";
import { captureSystemError } from "./utils/captureSystemError.js";
import { ErrorSeverity, SystemLayer, SystemModule } from "./modules/SystemErrorLog/systemErrorLogService.js";

loadEnv();

export const app = express();

if (process.env.TRUST_PROXY?.toLowerCase() === "true") {
  app.set("trust proxy", true);
}

// Browsers must come from an allowed origin, but API tools without Origin stay usable.
app.use(requestContextMiddleware);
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
    void captureSystemError(err, {
      module: SystemModule.SYSTEM,
      layer: SystemLayer.MIDDLEWARE,
      severity: ErrorSeverity.MEDIUM,
      request: req,
      details: {
        reason: "invalid_json_payload",
      },
      serviceName: "express.json",
    });

    return res.status(400).json({
      message: "Invalid JSON payload",
    });
  }

  void captureSystemError(err, {
    module: SystemModule.SYSTEM,
    layer: SystemLayer.MIDDLEWARE,
    severity: ErrorSeverity.HIGH,
    request: req,
    details: {
      reason: "unhandled_express_error",
    },
    serviceName: "globalErrorMiddleware",
  });

  return res.status(500).json({
    message: "Internal server error",
  });
});

app.get("/health", (_req, res) => {
  res.send("OK");
});
