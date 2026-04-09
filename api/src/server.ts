import { loadEnv } from "./config/env.js";

loadEnv();

const { app } = await import("./app.js");
const { ensureDocumentStorageReady } = await import("./storage/documentStorage.js");
const PORT = Number(process.env.PORT) || 3000;

ensureDocumentStorageReady()
  .catch((error) => {
    console.error("Document storage bootstrap failed", error);
    process.exit(1);
  })
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  });
