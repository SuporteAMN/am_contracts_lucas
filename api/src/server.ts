import { loadEnv } from "./config/env.js";

loadEnv();

const { app } = await import("./app.js");
const { ensureDocumentStorageReady } = await import("./storage/documentStorage.js");
const PORT = process.env.PORT || 3000;

ensureDocumentStorageReady()
  .catch((error) => {
    console.error("Document storage bootstrap failed", error);
    process.exit(1);
  })
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  });
