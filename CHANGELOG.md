# Changelog

All notable changes to mermaid-cli-batch are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html). For this tool, the numbers mean:

- **Major:** projects that use the tool need changes, for example because an option is removed or a newer major version of Mermaid is required
- **Minor:** something new that does not require changes, like another option
- **Patch:** only bug fixes

Versions that only changed the documentation or the help text (0.2.1 to 0.2.5) are not listed, except for the newest one.

## [Unreleased]

## [1.1.0] - 2027-01-02

### Added

- draw [box-dot-line](https://github.com/ulfschneider/box-dot-line) diagrams, which show software components, the data that flows between them, and who is calling whom. No configuration is needed

## [1.0.1] - 2026-12-31

### Changed

- add the date of version 1.0 to the README, which is also shown on npm

## [1.0.0] - 2026-12-31

### Added

- allow users to update Mermaid independent of the tool, with `npm install mermaid@latest`
- set a theme or other Mermaid settings for all charts, and add Mermaid extensions, with the option `--config`
- find files with glob patterns in quotes, like `"charts/**/*.mmd"`, which works the same in every shell and on Windows
- show the warnings of Mermaid, for example when a chart uses a feature that needs a Mermaid extension

### Changed

- **Breaking:** require Mermaid 13 or later as a peer dependency. Charts look different than with Mermaid 11, and CSS that targets elements inside of the SVG may need changes
- **Breaking:** require Node.js 22.17 or later
- **Breaking:** end with the exit code 1 if a file can not be transformed, a file is not found, or there is no input. A build that ignored broken charts before will stop now
- render charts directly in Node.js, without a browser, which is a lot faster
- give a chart a short id that stays the same every time, derived from its definition, so that images only change when the chart changes
- show the error message of Mermaid when a chart can not be rendered
- write errors and warnings to stderr

### Removed

- remove the peer dependency to Playwright

### Fixed

- transform the other files when a file is missing
- report an error when two files with the same name would be written to the same image in the output folder, instead of overwriting the first one
- show a short message for a wrong option, instead of a stack trace

## [0.2.5] - 2025-08-09

### Changed

- improve the documentation

## [0.2.0] - 2025-08-03

### Added

- run the tool with `npx mermaid-cli-batch`

### Removed

- remove the options `configFile` and `cssFile`

## [0.1.1] - 2025-08-02

### Fixed

- fix the module type of the package

## [0.1.0] - 2025-08-02

### Added

- transform multiple Mermaid chart definition files into SVG images, and optionally PNG images

[unreleased]: https://github.com/ulfschneider/mermaid-cli-batch/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/ulfschneider/mermaid-cli-batch/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/ulfschneider/mermaid-cli-batch/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/ulfschneider/mermaid-cli-batch/compare/dd3ba31...v1.0.0
[0.2.5]: https://github.com/ulfschneider/mermaid-cli-batch/compare/4727324...dd3ba31
[0.2.0]: https://github.com/ulfschneider/mermaid-cli-batch/compare/0ceb380...31cf0ae
[0.1.1]: https://github.com/ulfschneider/mermaid-cli-batch/compare/47be561...0ceb380
[0.1.0]: https://github.com/ulfschneider/mermaid-cli-batch/commit/47be561
