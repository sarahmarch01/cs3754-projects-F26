# CS 3754 Exercise 2

**Goal.** For this exercise you will write an ESM module, short for ECMAScript
module, that passes the unit tests we provide. This is still a dry run, since the
functions and classes in that module serve no purpose beyond passing the tests.
(You do get a green checkmark for each test, though.) The learning goals are to
become comfortable with classes, inheritance, and higher-order functions, and to
implement a React-style `useState` hook. Try to do without AI agent support,
because writing the hook yourself is the only reliable way to understand how
`useState` remembers state across calls.

**Tooling.** This exercise also introduces several tools that professional
JavaScript development relies on, namely a linter, a code formatter, and a test
runner.

# Getting Started

**Clone and install.** Clone the repository and install the packages that it
depends on, which the following three commands do in order.

```
git clone git@git.cs.vt.edu:cs3754-f26/exercise2.git
cd exercise2
npm install
```

**Write `ex2.js`.** Create that file at the top level of the directory, since it
is the only file you write for this exercise. The test file imports eleven named
exports from it, so read [ex2.test.js](ex2.test.js) first and let its
expectations drive what you write. For example, its first import is `term`, a
string constant that must equal `'Fall 2026'`. Run `npm run test` as often as you
like, because every test that passes confirms one more export.

The remainder of this README explains the tools we configured for you, and you
can skip ahead to [Running the Tests](#running-the-tests) if you would rather
start writing code immediately.

# Setup

This repository ships a `package.json` and a `package-lock.json` that record
every package the exercise needs, and you will find those packages listed in the
`devDependencies` section. Each package listed there was installed with
`npm install --save-dev <packagename>`, which downloads the package and adds an
entry to that section. Running `npm install` once installs all of them, so you do
not need to install any package individually.

We use three packages in this exercise, and each of them plays a distinct role.

- [ESLint](https://eslint.org/) checks code quality.
- [Prettier](https://prettier.io/) checks and applies code formatting.
- [vitest](https://vitest.dev/) runs the unit tests.

**Linting versus formatting.** ESLint and Prettier solve two different problems,
compared in [Prettier vs Linters](https://prettier.io/docs/comparison). Prettier
handles formatting, such as the number of spaces used for indentation, whereas
ESLint enforces code quality rules that catch mistakes and likely errors. For
example, the [eslint.config.js](eslint.config.js) in this repository enables
`no-unused-vars`, which reports any variable that you declare and never read.

**Why `eslint-config-prettier`.** ESLint was designed to check both formatting
and code quality, but we want Prettier to own every formatting decision. The
[eslint-config-prettier](https://github.com/prettier/eslint-config-prettier#installation)
package therefore turns off the ESLint rules that would conflict with Prettier.
Our rationale is that Prettier is opinionated, which frees us from making these
mostly irrelevant decisions ourselves.

**Configuration.** Little configuration of our own remains once these packages
are installed, because each of them ships sensible defaults. ESLint configuration
was traditionally complex, but the
[flat config](https://eslint.org/blog/2022/08/new-config-system-part-2/) system
introduced in 2022 simplified it considerably. Prettier fixes the vast majority
of its options by design and leaves only a few configurable, namely those where
developers hold no widely shared agreement. The full list of those configurable
options appears in the [Prettier options](https://prettier.io/docs/options)
documentation, which marks the default value for each one.

Prettier reads options from the `prettier` block in `package.json` or from a
`.prettierrc` file, and it also consults a file called `.editorconfig`. The
[`.prettierrc`](.prettierrc) we provide sets only `singleQuote`, because the code
in this repository uses single quotes.

[EditorConfig](https://editorconfig.org/) is a configuration file format that
many editors, IDEs, and other tools read, Prettier among them. The
[`.editorconfig`](.editorconfig) we provide sets spaces instead of tabs, the
2-character indentation common among JavaScript developers, and Unix line
endings. Prettier already defaults to some of these, but stating them explicitly
helps your editor choose the same defaults.

You can run both tools from the command line or from inside VSCode, and the two
sections below describe each of those approaches in turn.

## Use of ESLint and Prettier on the command line

The TAs grade your submission from the command line and verify there that your
code follows the code quality and formatting guidelines. To check for code
quality issues, run ESLint.

```
npm run lint
```

To check for formatting issues, run Prettier.

```
npm run formatcheck
```

`formatcheck` is not a standard command but a script we added to the `scripts`
section of `package.json`, and it runs `prettier -c .` across the repository.
Similarly, `npm run format` rewrites your files in place instead of only
reporting the files that need reformatting.

## Setting Up VSCode

The second way to use these tools is through your editor, which underlines
problems as you type rather than only when you run a command. Other editors
support EditorConfig, Prettier, and ESLint as well, but we describe Visual Studio
Code here, commonly called VSCode. Do not confuse it with Visual Studio, which
also comes from Microsoft. Visual Studio is a Windows-only IDE, whereas VSCode is an
extensible multi-platform editor written in JavaScript that runs on Windows,
macOS, and Linux.

Support for both ESLint and Prettier is integrated into VSCode through
extensions, so install the following three from the extension panel.

- [EditorConfig for VS Code](https://marketplace.visualstudio.com/items?itemName=EditorConfig.EditorConfig)
  reads the spaces and indentation settings from `.editorconfig` and activates
  them in the editor, and the Prettier extension below reads the same settings.
- [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)
  by Esben Petersen reformats code according to Prettier's rules from inside the
  editor. Look for the `Format Selection` and `Format Document` commands in the
  Command Palette.
- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
  by Dirk Baeumer runs ESLint inside VSCode, which underlines any code that
  violates a code quality rule.

Both the Prettier and the ESLint extension pick up the project settings described
above. Once everything works, your editor underlines code quality issues as you
type and reformats your code on request.

# Running the Tests

Run the tests with `npm run test`, which fails on your first attempt with the
following error.

```
...
 Error: Cannot find module './ex2.js' imported from ...
...
```

That failure is expected, because you have not yet created `ex2.js` with your
code, and a complete solution passes all 16 tests in that single test file. We
use the [vitest testing framework](https://vitest.dev/) here because it runs ESM
directly and needs no separate transpilation step.

# Deliverable

When your tests pass, prepare a presentation of no more than 5 slides and record
a video of yourself narrating it in no more than 4 minutes. We enforce both
limits strictly, so check your slide count and recording length before you
submit. In your narrated presentation, discuss the following four points.

- What this exercise was about, as a synopsis.
- What you learned about JavaScript, or what surprised you about it.
- The environment in which you run node.js, on one dedicated slide.
- What use you made of generative AI, if any.
