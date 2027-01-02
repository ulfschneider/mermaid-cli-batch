import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const CLI = fileURLToPath(new URL("../index.mjs", import.meta.url));
const CHARTS = fileURLToPath(new URL("charts", import.meta.url));
const { version } = JSON.parse(
  fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

const GOOD = "flowchart LR\nA-->B\n";
const OTHER = "flowchart LR\nC-->D\n";
const BROKEN = "flowchart LR\nA[[[broken\n";

/** A temporary folder with the given files, and a function to run the tool inside of it */
function setup(t, files = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "mermaid-cli-batch-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    fs.writeFileSync(path.join(folder, name), content);
  }
  return {
    run: (...args) => {
      // without a shell, therefore patterns arrive as they are
      const { status, stdout, stderr } = spawnSync(
        process.execPath,
        [CLI, ...args],
        { cwd: folder, encoding: "utf8" },
      );
      return { status, stdout, stderr };
    },
    file: (name) => path.join(folder, name),
    read: (name) => fs.readFileSync(path.join(folder, name), "utf8"),
    exists: (name) => fs.existsSync(path.join(folder, name)),
  };
}

const SILENT = { status: 0, stdout: "", stderr: "" };

test("renders all example charts as SVG and PNG", async (t) => {
  const { run, read, file } = setup(t);
  assert.deepEqual(
    run("--input", `${CHARTS}/*.mmd`, "--output", "out", "--screenshot"),
    SILENT,
  );

  const names = fs.readdirSync(CHARTS).map((name) => path.parse(name).name);
  assert.ok(names.length > 10);
  for (const name of names) {
    const svg = read(`out/${name}.svg`);
    assert.match(svg, /^<svg [^]*<\/svg>\s*$/, name);
    // only browsers understand CSS variables
    assert.doesNotMatch(svg, /var\(--/, name);

    const [, width, height] = svg.match(/viewBox="\S+ \S+ (\S+) (\S+)"/);
    const png = sharp(file(`out/${name}.png`));
    const metadata = await png.metadata();
    assert.ok(Math.abs(metadata.width - width) <= 1, name);
    assert.ok(Math.abs(metadata.height - height) <= 1, name);
    // transparent background, but not an empty image
    const { channels } = await png.stats();
    assert.equal(channels[3].min, 0, name);
    assert.equal(channels[3].max, 255, name);
  }
});

test("writes the SVG next to the chart definition, without a PNG", (t) => {
  const { run, exists } = setup(t, { "a/one.mmd": GOOD });
  assert.deepEqual(run("-i", "a/one.mmd"), SILENT);
  assert.ok(exists("a/one.svg"));
  assert.ok(!exists("a/one.png"));
});

test("accepts multiple files, like the shell provides them", (t) => {
  const { run, exists } = setup(t, {
    "one.mmd": GOOD,
    "two.mmd": OTHER,
    "three.mmd": GOOD,
  });
  assert.deepEqual(
    run("--input", "one.mmd", "two.mmd", "--output", "out", "-i", "three.mmd"),
    SILENT,
  );
  for (const name of ["one", "two", "three"]) {
    assert.ok(exists(`out/${name}.svg`), name);
  }
});

test("finds files of nested folders, each only once", (t) => {
  const { run, exists } = setup(t, {
    "one.mmd": GOOD,
    "a/b/two.mmd": OTHER,
    "folder.mmd/three.txt": "",
  });
  const { status, stdout } = run("--verbose", "-i", "**/*.mmd", "one.mmd");
  assert.equal(status, 0);
  assert.equal(stdout.match(/Transforming/g).length, 2);
  assert.ok(exists("one.svg"));
  assert.ok(exists("a/b/two.svg"));
});

test("accepts file names that look like a pattern", (t) => {
  const { run, exists } = setup(t, { "[slug].mmd": GOOD });
  assert.deepEqual(run("--input", "[slug].mmd"), SILENT);
  assert.ok(exists("[slug].svg"));
});

test("a broken file does not affect the other files", (t) => {
  const { run, exists } = setup(t, {
    "a.mmd": BROKEN,
    "b.mmd": "\n",
    "c.mmd": GOOD,
  });
  const { status, stderr } = run("-i", "missing.mmd", "a.mmd", "b.mmd", "c.mmd");
  assert.equal(status, 1);
  assert.match(stderr, /No file found for missing\.mmd/);
  assert.match(stderr, /Error transforming a\.mmd: .*line 2/);
  assert.match(stderr, /Error transforming b\.mmd: the file is empty/);
  assert.ok(!exists("a.svg"));
  assert.ok(exists("c.svg"));
});

test("does not overwrite an image with the one of another file", (t) => {
  const { run, read } = setup(t, { "a/chart.mmd": GOOD, "b/chart.mmd": OTHER });
  const { status, stderr } = run("-i", "*/chart.mmd", "-o", "out");
  assert.equal(status, 1);
  assert.match(stderr, /b.chart\.mmd: it would overwrite the image of a.chart/);
  assert.match(read("out/chart.svg"), />A</);
});

test("ids are reproducible and different per chart", (t) => {
  const { run, read } = setup(t, {
    "one.mmd": GOOD,
    "same.mmd": GOOD,
    "two.mmd": OTHER,
  });
  assert.deepEqual(run("-i", "*.mmd"), SILENT);
  const id = (name) => read(name).match(/<svg[^>]* id="([^"]+)"/)[1];
  assert.match(id("one.svg"), /^mermaid-[0-9a-hjkmnp-tv-z]{6}$/);
  assert.equal(id("one.svg"), id("same.svg"));
  assert.notEqual(id("one.svg"), id("two.svg"));
});

test("uses the configuration, for SVG and PNG", (t) => {
  const { run, read, file } = setup(t, {
    "chart.mmd": GOOD,
    "forest.json": '{"theme":"forest"}',
    "forest.mjs": 'export default { theme: "forest" }',
    "variables.json": '{"theme":"forest","output":{"cssVariables":true}}',
  });
  const render = (output, ...args) => {
    assert.deepEqual(run("-i", "chart.mmd", "-s", "-o", output, ...args), SILENT);
    return {
      svg: read(`${output}/chart.svg`),
      png: fs.readFileSync(file(`${output}/chart.png`)),
    };
  };
  const plain = render("plain");
  const json = render("json", "--config", "forest.json");
  const module = render("module", "-c", "forest.mjs");
  const variables = render("variables", "-c", "variables.json");

  assert.notEqual(json.svg, plain.svg);
  assert.notDeepEqual(json.png, plain.png);
  assert.deepEqual(module, json);
  assert.match(variables.svg, /var\(--/);
  assert.deepEqual(variables.png, json.png);
});

test("a configuration can add Mermaid extensions", (t) => {
  const chart = "---\nconfig:\n  layout: elk\n---\nflowchart LR\nA-->B\n";
  const { run } = setup(t, { "chart.mmd": chart });
  const without = run("-i", "chart.mmd");
  assert.equal(without.status, 0);
  assert.match(without.stderr, /chart\.mmd: .*layout-elk/);

  // next to the installed packages, like in a project that uses the tool
  const config = fileURLToPath(new URL("elk.config.mjs", import.meta.url));
  assert.deepEqual(run("-i", "chart.mmd", "-c", config), SILENT);
});

test("draws box-dot-line diagrams without a configuration", (t) => {
  const { run, read } = setup(t, {
    "long.mmd": "box-dot-line\nA *-> B : order\n",
    "short.mmd": "bdl\nA *-> B : order\n",
    "broken.mmd": "bdl\nA *->\n",
  });
  assert.deepEqual(run("-i", "long.mmd", "short.mmd"), SILENT);
  for (const name of ["long.svg", "short.svg"]) {
    assert.match(read(name), /class="[^"]*mermaid-box-dot-line/, name);
    assert.match(read(name), /order/, name);
  }
  const { status, stderr } = run("-i", "broken.mmd");
  assert.equal(status, 1);
  assert.match(stderr, /Error transforming broken\.mmd: .*line 2/);
});

test("stops when the configuration is not usable", (t) => {
  const { run, exists } = setup(t, {
    "chart.mmd": GOOD,
    "broken.json": "{",
    "list.json": "[]",
    "nothing.mjs": "",
  });
  for (const name of ["missing.json", "broken.json", "list.json", "nothing.mjs"]) {
    const { status, stderr } = run("-i", "chart.mmd", "-c", name);
    assert.equal(status, 1, name);
    assert.ok(stderr.includes(`Error reading the configuration ${name}`), stderr);
  }
  assert.ok(!exists("chart.svg"));
});

test("explains how to use it", (t) => {
  const { run } = setup(t);
  const help = run("--help");
  assert.equal(help.status, 0);
  for (const name of ["input", "output", "screenshot", "config", "verbose"]) {
    assert.ok(help.stdout.includes(`--${name}`), name);
  }
  assert.deepEqual(run("-V"), {
    ...SILENT,
    stdout: `mermaid-cli-batch version ${version}\n`,
  });
  for (const args of [[], ["--unknown"], ["--input"]]) {
    const { status, stderr } = run(...args);
    assert.equal(status, 1);
    assert.match(stderr, /use --help/);
    assert.doesNotMatch(stderr, /at .*index\.mjs/);
  }
});
