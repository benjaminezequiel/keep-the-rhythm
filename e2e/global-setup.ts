import { execSync } from "node:child_process";
import { REPO_ROOT } from "./harness";

export default function globalSetup(): void {
	execSync("npm run build", { cwd: REPO_ROOT, stdio: "inherit" });
}
