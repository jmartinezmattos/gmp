import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const branchEnvFile = join(root, ".env.local-branch");
if (existsSync(branchEnvFile)) {
  const branchEnv = parseEnv(readFileSync(branchEnvFile, "utf8"));
  if (!branchEnv.DATABASE_URL || !branchEnv.DATABASE_URL_UNPOOLED) {
    throw new Error("La configuración de la rama local está incompleta.");
  }
  process.env.DATABASE_URL = branchEnv.DATABASE_URL;
  process.env.DATABASE_URL_UNPOOLED = branchEnv.DATABASE_URL_UNPOOLED;
  process.env.GMP_LOCAL_BRANCH = "1";
  console.log("API local: usando la rama de prueba configurada.");
}
const localPython = join(
  root,
  ".venv",
  ...(process.platform === "win32"
    ? ["Scripts", "python.exe"]
    : ["bin", "python"]),
);
const result = spawnSync(
  existsSync(localPython) ? localPython : "python",
  ["-m", "uvicorn", "backend.app:app", "--reload", "--port", "8006"],
  { cwd: root, stdio: "inherit" },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
