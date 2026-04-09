import { access } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

async function exists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      shell: process.platform === "win32",
    });

    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`Seed command failed with exit code ${code ?? "unknown"}`));
    });

    child.on("error", reject);
  });
}

const distSeed = path.resolve(process.cwd(), "dist/config/seed.js");
const srcSeed = path.resolve(process.cwd(), "src/config/seed.ts");

if (await exists(distSeed)) {
  await run("node", [distSeed]);
} else {
  await run("tsx", [srcSeed]);
}
