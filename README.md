# mermaid-cli-batch

A command line tool to transform multiple [Mermaid](https://mermaid.js.org) chart definition files in one pass into SVG images, and PNG images if you like.

> **New in version 1.0 (December 2026):** The setup gets a lot simpler, and rendering is much faster. Charts are rendered directly with Mermaid 13, without a browser. You don´t have to install Playwright and download Chromium any more, and you can update Mermaid yourself. See how to [upgrade from version 0.2](#upgrade-from-version-02).

Write each chart into its own text file, for example `charts/decision.mmd`:

```
flowchart LR
A(["Start"]) --> B{"Decision"}
B --> C["Option A"] & D["Option B"]
```

and transform all of them with a single command:

```sh
npx mermaid-cli-batch --input "charts/*.mmd"
```

You get an image for each file, here `charts/decision.svg`.

See the [changelog](https://github.com/ulfschneider/mermaid-cli-batch/blob/main/CHANGELOG.md) for what is new in each version.

## Install

```sh
npm install mermaid-cli-batch mermaid
```

This installs two packages: the tool, and Mermaid, which draws the charts. The tool requires Node.js 22.17 or later and Mermaid 13 or later. No browser is needed to render the charts.

## Use

Transform all `.mmd` files of a folder and its subfolders:

```sh
npx mermaid-cli-batch --input "charts/**/*.mmd"
```

Put patterns in quotes. Then they work the same in every shell and on Windows.

Transform individual files, and write SVG and PNG images into the folder `images`:

```sh
npx mermaid-cli-batch --input one.mmd two.mmd --output images --screenshot
```

To transform the charts as part of your build, add the command to the scripts in your `package.json`:

```json
{
  "scripts": {
    "charts": "mermaid-cli-batch --input \"charts/*.mmd\" --output images"
  }
}
```

## Options

| Option         | Short | Description                                                                                       |
| -------------- | ----- | ------------------------------------------------------------------------------------------------- |
| `--input`      | `-i`  | The files to process. Can be multiple files and glob patterns                                     |
| `--output`     | `-o`  | The output folder. Without it, the images are written next to their chart definition files        |
| `--screenshot` | `-s`  | Write a PNG image in addition to the SVG image                                                    |
| `--config`     | `-c`  | The Mermaid configuration, as a `.json`, `.js` or `.mjs` file, for example to [set a theme](#set-a-theme) |
| `--verbose`    |       | Detailed logging                                                                                  |
| `--help`       | `-h`  | Print the help                                                                                    |
| `--version`    | `-V`  | Print the version                                                                                 |

All images are written directly into the output folder, without subfolders. Two files with the same name, like `a/chart.mmd` and `b/chart.mmd`, would get the same image there. The tool reports an error for the second one and keeps the first image.

## Errors

When a chart is broken, the tool shows the error message of Mermaid and continues with the other files. At the end, the exit code is `1` if there was an error with at least one file, otherwise it is `0`. This way, a broken chart stops your build.

## Set a theme

Without a theme, you get the default look of Mermaid. To change it for all charts, write a file with the [configuration of Mermaid](https://mermaid.js.org/config/schema-docs/config.html), for example `mermaid.json`:

```json
{
  "theme": "forest"
}
```

and hand it over to the tool:

```sh
npx mermaid-cli-batch --input "charts/*.mmd" --config mermaid.json
```

Themes are for example `default`, `neutral`, `dark`, `forest` and `base`. To make your own theme, start with `base`, and set your own colors and font:

```json
{
  "theme": "base",
  "themeVariables": {
    "primaryColor": "#fff3c4",
    "primaryBorderColor": "#b45309",
    "primaryTextColor": "#451a03",
    "lineColor": "#78716c",
    "fontFamily": "Verdana, sans-serif"
  }
}
```

The Mermaid documentation lists [all theme variables](https://mermaid.js.org/config/theming.html).

To set a theme for a single chart, put it at the beginning of the chart definition:

```
---
config:
  theme: forest
---
flowchart LR
A(["Start"]) --> B{"Decision"}
```

## Box-dot-line diagrams

> **New in version 1.1 (January 2027)**

In addition to the chart types of Mermaid, the tool draws [box-dot-line](https://github.com/ulfschneider/box-dot-line) diagrams. They show software components, the data that flows between them, and who is calling whom. You don´t have to install or configure anything for it. Start the chart definition with `box-dot-line`, or with the short form `bdl`:

```
box-dot-line
shop["Online shop"]
1: shop *-> Billing : order
2: Billing *-> shop : invoice
```

The arrow shows where the data goes, and the dot shows who is calling. See [how to write a diagram](https://github.com/ulfschneider/box-dot-line#write-a-diagram) for everything that is possible.

## PNG images

PNG images have a transparent background and the same size as the chart. The text is drawn with the fonts that are installed on your computer. Small Linux systems, like some Docker images, have no fonts at all. Install one there, for example with `apt-get install fonts-liberation`.

## Math, HTML labels and ELK

Mermaid 13 needs additional Mermaid extensions for math formulas (`$$…$$`), HTML in labels and the ELK layout. Without the extension, Mermaid draws a simpler chart, and the tool shows a warning.

Add extensions in a configuration file that ends with `.mjs`. For example, to use the ELK layout, run `npm install @mermaid-js/layout-elk` and write the file `mermaid.config.mjs`:

```js
import elkLayouts from '@mermaid-js/layout-elk'
import mermaid from 'mermaid'

mermaid.registerLayoutLoaders(elkLayouts)

export default {
  theme: 'neutral'
}
```

For math formulas and HTML in labels, run `npm install @mermaid-js/plugin-math @mermaid-js/plugin-html-labels` and register them in the same file:

```js
import htmlLabels from '@mermaid-js/plugin-html-labels'
import math from '@mermaid-js/plugin-math'
import mermaid from 'mermaid'

await mermaid.registerPlugins([math, htmlLabels])

export default {}
```

Then hand the file over with `--config mermaid.config.mjs`. The tool has to be installed in your project for this, so that both use the same Mermaid.

## Update Mermaid

Your project decides which version of Mermaid is used. To get new chart types and bug fixes, update Mermaid whenever you like. You don´t have to wait for a new version of the tool:

```sh
npm install mermaid@latest
```

## Embed SVG images into HTML

Every chart has its own id, so you can embed multiple SVG images into the same HTML page. The id is derived from the chart definition and stays the same until you change the chart.

The images contain fixed colors, to look right in all programs, not only in browsers. If you want to change the colors with the CSS of your page, let Mermaid write CSS variables into the SVG images. PNG images are not affected:

```json
{
  "output": { "cssVariables": true }
}
```

## Upgrade from version 0.2

1. Install the new version together with Mermaid:

   ```sh
   npm install mermaid-cli-batch@latest mermaid@latest
   ```

2. Remove Playwright, if you don´t use it for something else. Also remove `npx playwright install chromium` from your build scripts:

   ```sh
   npm uninstall playwright
   ```

3. Check your build. The tool now ends with the exit code `1` if there is a broken chart, a missing file, or no input. Before, a broken chart was only a message.
4. Check how your charts look. Mermaid 13 draws them differently than Mermaid 11, with other colors and sizes. CSS that targets elements inside of the SVG may need changes.

The options of version 0.2 work like before.
