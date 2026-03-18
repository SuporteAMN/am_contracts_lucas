import { app } from "./app.js";
import { ensureDocumentStorageReady } from "./storage/documentStorage.js";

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
