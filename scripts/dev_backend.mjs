import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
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
