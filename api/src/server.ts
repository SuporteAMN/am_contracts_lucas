import { loadEnv } from "./config/env.js";

loadEnv();

const { app } = await import("./app.js");
const { ensureDocumentStorageReady } = await import("./storage/documentStorage.js");
const { captureSystemError } = await import("./utils/captureSystemError.js");
const {
  ErrorSeverity,
  SystemLayer,
  SystemModule,
} = await import("./modules/SystemErrorLog/systemErrorLogService.js");
const PORT = Number(process.env.PORT) || 3000;

ensureDocumentStorageReady()
  .catch((error) => {
    void captureSystemError(error, {
      module: SystemModule.DOCUMENT,
      layer: SystemLayer.INFRASTRUCTURE,
      severity: ErrorSeverity.CRITICAL,
      details: {
        reason: "document_storage_bootstrap_failed",
      },
      serviceName: "ensureDocumentStorageReady",
    });
    console.error("Document storage bootstrap failed", error);
    process.exit(1);
  })
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  });
