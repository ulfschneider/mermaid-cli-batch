// Shows the results of the tool in the browser: npm run preview
// Renders test/charts, or other files: npm run preview "my-folder/*.mmd"
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const local = (name) => fileURLToPath(new URL(name, import.meta.url));
const inputs = process.argv.slice(2);
const folder = local("preview");
const page = path.join(folder, "index.html");

fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder);
const { status } = spawnSync(
  process.execPath,
  [
    local("../index.mjs"),
    "--screenshot",
    "--output",
    folder,
    "--input",
    ...(inputs.length ? inputs : [local("charts/*.mmd")]),
  ],
  { stdio: "inherit" },
);
process.exitCode = status;

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
const sections = fs
  .readdirSync(folder)
  .filter((name) => name.endsWith(".svg"))
  .map((file) => {
    const { name } = path.parse(file);
    const image = (type) =>
      `<figure><img src="${escapeHtml(encodeURIComponent(`${name}.${type}`))}" alt=""><figcaption>${type.toUpperCase()}</figcaption></figure>`;
    return `<h2>${escapeHtml(name)}</h2>\n<div>${image("svg")}${image("png")}</div>`;
  });

fs.writeFileSync(
  page,
  `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Preview of mermaid-cli-batch</title>
<style>
  body { max-width: 80rem; margin: 2rem auto; padding: 0 1rem; font-family: sans-serif; }
  h2 { margin-top: 3rem; }
  div { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; }
  figure { margin: 0; }
  img { max-width: 100%; }
  figcaption { color: #555; }
</style>
${sections.join("\n")}
</html>
`,
);
console.log(`Written to ${page}`);

if (!process.env.CI) {
  const [command, ...args] = {
    darwin: ["open"],
    win32: ["cmd", "/c", "start", ""],
  }[process.platform] ?? ["xdg-open"];
  spawn(command, [...args, page], { stdio: "ignore", detached: true })
    .on("error", () => console.log("Open the file in your browser"))
    .unref();
}
