#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs, styleText } from "node:util";
import boxDotLine from "box-dot-line";
import mermaid from "mermaid";
import pkg from "./package.json" with { type: "json" };

const OPTIONS = {
  input: { type: "string", short: "i", multiple: true, default: [] },
  output: { type: "string", short: "o" },
  screenshot: { type: "boolean", short: "s" },
  config: { type: "string", short: "c" },
  verbose: { type: "boolean" },
  help: { type: "boolean", short: "h" },
  version: { type: "boolean", short: "V" },
};

const HELP = `${pkg.name} version ${pkg.version}

Transform multiple Mermaid chart definition files in one pass into SVG images.

Usage:
  npx mermaid-cli-batch --input "charts/*.mmd"

Options:
  -i, --input <files>    The files to process. Each file contains one Mermaid chart
                         definition. Can be multiple files and glob patterns
  -o, --output <folder>  The output folder. Without it, the images are written next
                         to their chart definition files
  -s, --screenshot       Write a PNG image in addition to the SVG image
  -c, --config <file>    The Mermaid configuration, as a .json, .js or .mjs file
      --verbose          Detailed logging
  -h, --help             Print the help
  -V, --version          Print the version

The exit code is 1 if there was an error with at least one file, otherwise it is 0.`;

// Crockford´s Base32 has no i, l, o and u, to avoid mix-ups with 1, 0 and v
const BASE32 = "0123456789abcdefghjkmnpqrstvwxyz";
const ID_LENGTH = 6;

const PREFIX = `[${pkg.name}]`;

function log(message) {
  console.log(styleText("bold", PREFIX), message);
}

function logProblem(color, message) {
  const stream = process.stderr;
  console.error(
    styleText("bold", PREFIX, { stream }),
    styleText(color, message, { stream }),
  );
}

function logError(message) {
  logProblem("red", message);
  process.exitCode = 1;
}

/**
 * Calculate a short id from the chart definition. The same definition always gets the
 * same id, to have reproducible images. Different ids are needed for different charts,
 * because multiple SVG images can be embedded into a single HTML page.
 */
function createId(definition) {
  // FNV-1a hash
  let hash = 0x811c9dc5;
  for (let i = 0; i < definition.length; i++) {
    hash = Math.imul(hash ^ definition.charCodeAt(i), 0x01000193);
  }
  let id = "";
  for (let i = 0; i < ID_LENGTH; i++) {
    id += BASE32[(hash >>> (i * 5)) & 31];
  }
  return `mermaid-${id}`;
}

/**
 * @param {String[]} inputs File names and glob patterns
 * @returns {String[]} The file names, each file only once
 */
function findFiles(inputs) {
  const files = new Map();
  for (const input of inputs) {
    // a file name can contain characters that have a meaning in patterns, like [ and ]
    const found = fs.existsSync(input)
      ? [input]
      : fs
          .globSync(input)
          .filter((file) => fs.statSync(file).isFile())
          .sort();
    if (!found.length) {
      logError(`No file found for ${input}`);
    }
    for (const file of found) {
      files.set(path.resolve(file), file);
    }
  }
  return [...files.values()];
}

async function readConfig(fileName) {
  let config;
  if (path.extname(fileName) === ".json") {
    config = JSON.parse(fs.readFileSync(fileName, "utf8"));
  } else {
    config = (await import(pathToFileURL(path.resolve(fileName)).href)).default;
  }
  if (typeof config !== "object" || config === null || Array.isArray(config)) {
    throw new Error("the file has to provide an object");
  }
  return config;
}

async function createPng(definition, id) {
  // only loaded when needed, to start faster
  const { default: sharp } = await import("sharp");
  const { svg } = await mermaid.render(id, definition, {
    config: { output: { cssVariables: false } },
  });
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function transform(file, target, { screenshot, verbose }) {
  if (verbose) {
    log(`Transforming ${file}`);
  }
  const definition = fs.readFileSync(file, "utf8");
  if (!definition.trim()) {
    throw new Error("the file is empty");
  }

  const write = (extension, content) => {
    if (verbose) {
      log(`Writing ${target}${extension}`);
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target + extension, content);
  };

  const id = createId(definition);
  const { svg, warnings } = await mermaid.render(id, definition);
  for (const warning of warnings) {
    logProblem("yellow", `${file}: ${warning.message}`);
  }
  write(".svg", svg);

  if (screenshot) {
    write(".png", await createPng(definition, id));
  }
}

async function processCharts({ input, output, config: configFile, ...options }) {
  // before the configuration is read, because it can add plugins as well
  await mermaid.registerPlugins([boxDotLine]);

  let config = {};
  if (configFile !== undefined) {
    try {
      config = await readConfig(configFile);
    } catch (err) {
      logError(`Error reading the configuration ${configFile}: ${err.message}`);
      return;
    }
  }
  // By default, Mermaid writes colors as CSS variables, which only browsers understand.
  // With the values instead, the images look right in all programs.
  mermaid.initialize({
    ...config,
    output: { cssVariables: false, ...config.output },
  });

  const sources = new Map();
  for (const file of findFiles(input)) {
    const { dir, name } = path.parse(file);
    const target = path.join(output ?? dir, name);
    const key = path.resolve(target);
    if (sources.has(key)) {
      logError(
        `Error transforming ${file}: it would overwrite the image of ${sources.get(key)}`,
      );
      continue;
    }
    sources.set(key, file);

    try {
      await transform(file, target, options);
    } catch (err) {
      logError(`Error transforming ${file}: ${err.message}`);
    }
  }
}

function readArguments() {
  const { values, positionals } = parseArgs({
    options: OPTIONS,
    allowPositionals: true,
  });
  // the shell replaces *.mmd by multiple file names, and only the first one belongs to --input
  return { ...values, input: [...values.input, ...positionals] };
}

async function main() {
  let args;
  try {
    args = readArguments();
  } catch (err) {
    logError(`${err.message}\nTo get a list of the options, use --help`);
    return;
  }

  if (args.help) {
    console.log(HELP);
  } else if (args.version) {
    console.log(`${pkg.name} version ${pkg.version}`);
  } else if (!args.input.length) {
    logError("There is no input\nTo get a list of the options, use --help");
  } else {
    await processCharts(args);
  }
}

await main();
