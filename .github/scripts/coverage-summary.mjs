// Prints an Istanbul coverage-summary.json (from Vitest or Jest) as a Markdown table.
//   node coverage-summary.mjs "Website" frontend/coverage/coverage-summary.json >> "$GITHUB_STEP_SUMMARY"
import fs from "node:fs";

const [title, file] = process.argv.slice(2);
if (!fs.existsSync(file)) {
  console.log(`### ${title} coverage\n\nNo coverage report: the tests didn't finish.`);
  process.exit(0);
}
const { total } = JSON.parse(fs.readFileSync(file, "utf8"));
const metrics = ["lines", "statements", "branches", "functions"];
console.log(`### ${title} coverage\n`);
console.log(`| ${metrics.map((m) => m[0].toUpperCase() + m.slice(1)).join(" | ")} |`);
console.log(`| ${metrics.map(() => "---:").join(" | ")} |`);
console.log(`| ${metrics.map((m) => `${total[m].pct}%`).join(" | ")} |`);
