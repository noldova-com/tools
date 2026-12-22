# Tools

Development tools from Noldova.

## Packages

| Package | What it is |
|---|---|
| `@noldova/tools.pipelines` | The steps of a build and release pipeline that work the same on any host: checks of the commit and its version, checks of the packed archives, publishing them to npm, and keeping a registry's newest versions |
| `@noldova/tools.pipelines.github` | Runs those steps on GitHub Actions: the command line a workflow calls, GitHub's environment, tags, GitHub Packages' versions and annotations |

[documents/ARCHITECTURE.md](documents/ARCHITECTURE.md) lists what each package owns.
Each package lives in `src/`, in a folder named after it, such as `src/noldova.tools.pipelines` for `@noldova/tools.pipelines`, and its README says how to install and use it.

## Build and test

The toolchain is Node.js 26.14.0 with npm 11.21.3, as `package.json` pins them.

```bash
npm run build
```

```bash
npm test
```

`npm run build` and `npm test` run the `build` and `test` steps of the published `pipelines` command, which `.pipelines/package.json` pins and `.pipelines/package-lock.json` locks, from `.pipelines/node_modules`.
There it stays apart from the packages this repository builds, so the code under change never builds or tests itself; to move to a newer version, change the pin and refresh that lock.
`npm run build` installs that tool when `.pipelines/node_modules` doesn't hold what its lock locks, and the locked development packages, TypeScript, Node.js's type declarations, the test runner `@noldova/context.testing` and the packages' dependencies, when `node_modules` doesn't hold them, both without running install scripts; then it builds, packs and installs every package, as `build.json` lists them, into `_build/` and `_packages/`.
Every package takes its version from `version.json` at the repository's root, such as `{ "version": "0.0.2" }`, or from the `--version` option, such as for a nightly version:

```bash
npm run build -- --version 0.0.5-nightly.20261102
```

The build writes the checkout's head commit into every package's `package.json` as `gitHead`, so each published version names the commit it was built from; it fails before building when it can't read the commit or doesn't run at the root of a git checkout.
The build copies the repository's `LICENSE` into every package; `npm run build --silent -- --list-copies` builds nothing and prints those copies, one per line, and then `end of copies`, as `pipelines archive` reads them.
`npm test` compiles and runs every package's tests and fails unless they cover all of the packages' source.
Two options shorten its output, as the CI run uses them:

```bash
npm test -- --skip-test-details --skip-coverage-details
```

- `--skip-test-details` hides the line of each passing test; failures, skipped tests and the totals still print.
- `--skip-coverage-details` hides the coverage rows of fully covered files; files with gaps and the overall row still print.

## Checks

Every pull request into `main` must pass its checks before it merges.

| Check | What it verifies |
|---|---|
| Check / Linked issue | `.github/workflows/require-linked-issue.yml`, the "PR" workflow: the PR description has a standalone `Issue: #N`, `Issue #N` or closing reference, such as `Closes #N`, that names an issue in this repository. |
| Check / Runner / Versions | The shared check's own call of the shared settings, which name the runner "Check / Linked issue" uses. |
| Versions / Versions | The caller's own call of the organization's shared settings, `.github`'s `versions.yml`, which name the runner and the Node.js version of "Version check". |
| Version check | `npm run build -- --version 01.0.0`, run without `GITHUB_ACTIONS` so its expected failure is plain text and no annotation, fails with the published `Version`'s message, and leaves every tracked file unchanged and no untracked one. |
| Build and test / Versions / Versions | The shared settings name the Node.js and npm versions and the runner for each target of "Build and test". |
| Build and test / Linux x64 | `.github/workflows/build-and-test.yml`, the "Build and test" workflow, calls `.github`'s shared `build-and-test.yml` with the tool from this repository: one job, on the GitHub-hosted runner the shared settings name for Linux x64; `npm run build` installs the locked packages with `npm ci --ignore-scripts`, then builds, packs and installs every package; the tool is installed from the packed archives, and its steps check that the Node.js and npm versions are the ones the shared settings name, that `.gitattributes` holds `* text=auto eol=lf` and every tracked text file uses LF line endings and ends with exactly one newline; `npm test` runs every test with the coverage gate; the build and the tests leave every tracked file unchanged; a second build of the same commit, in another folder, packs byte-identical archives; and `pipelines archive` checks the archives as the release does. |
| Build and test / All targets | Passes only when "Build and test / Versions / Versions" and "Build and test / Linux x64" pass. |

The coverage gate has no exclusions: every line, branch and function of both packages' sources is covered.
One test pauses for a fixed time: `stopsAProgramThatRunsLongerThanItsTimeAsync` in `src/noldova.tools.pipelines/tests/services/process-runner.test.ts` starts a program that would run for a minute and waits half a second for the timeout under test to stop it.
`build.json`'s `testTimeoutMilliseconds`, the suite's hang limit, is 30000: a test that reaches it fails, named with what it waited for.
The `test` step of the pinned tool runs every test under it and then prints the ten slowest; tools' own checks read it since `.pipelines` moved to 0.0.22.

We measured the whole file without coverage on our test machines. Each median covers three runs.

| Test file | Linux median | Windows median |
| --- | ---: | ---: |
| `src/noldova.tools.pipelines/tests/services/shapes-step.test.ts` | 1.09 s | 3.79 s |

The tests compare real Git commits and load TypeScript to distinguish repository interfaces from external options.
The shape examples share one TypeScript program. Malformed source and package declarations need a separate program because syntax errors stop the check before shape analysis.
This file's slowest test, `namesSyntaxErrorsInSourceAndPackageDeclarationsWithoutTheCallersCompilerAsync`, took 3.139 s with coverage in the [hosted Linux run](https://github.com/noldova-com/tools/actions/runs/51052082118/job/157626544927).
The slowest test in that run, `relocksAFolderThatPinsTheDependentsOwnUnpublishedPackageAsync`, took 3.934 s. The 30 s hang limit is about 7.6 times that duration. The limit rises only when it falls under three times a hosted run's slowest test.
Tests that need a checkout, a git repository or a clone of their own, such as those that use `git-repository.fixture.ts` and `git-clone.fixture.ts`, make it in a new folder under the system's temporary folder, outside `_build`, so that git never takes it for part of this checkout, and remove the folder when they end.

## Releases

A maintainer releases both packages with the "Release npm packages" workflow, `.github/workflows/release-npm.yml`, started from `main` with the version, which `version.json` holds at the commit, and the full id of the commit on `main`: in the repository's Actions tab, choose "Release npm packages", then "Run workflow" on `main`, or run

```bash
gh workflow run release-npm.yml --ref main -f version=<version> -f commit=<full commit id>
```

It runs only from `main`, on GitHub-hosted runners, with the tool built from the commit itself, and takes the registry, the scope and the access from the shared versions workflow:

| Job | What it does |
|---|---|
| Check and build | With read access only: checks that the commit is on `main`, builds the packages, checks the source with `pipelines source` and the archives with `pipelines archive`, and keeps the archives for the next jobs. |
| Tag the commit | With write access to the contents: tags the commit `v<version>` with `pipelines tag` before the publish waits for approval, while the commit is most likely still `main`'s latest, since GitHub refuses a tag at a commit whose workflow files differ from `main`'s to the job's own token; it passes when the tag is already there at the commit. |
| Publish to npm | Waits in the `release` environment, which npm's trusted publishing names, for a reviewer's approval; then checks the commit out, installs the tool from the checked archives, and checks and publishes them with `pipelines publish` to npm's registry, public, with provenance, through trusted publishing: npm takes the job's ID token, and no npm token is stored. |
| Propose the version to dependents | Runs the shared `update-dependents.yml`, which proposes the version to each repository that pins these packages exactly, in one pull request each, with a GitHub App's token whose key the `version-updates` environment holds; a public release reaches public repositories only. |

A version keeps its tag even when its publish is denied or fails, so a rerun can publish it; to release that commit's changes under another version instead, bump `version.json`.
A rerun never publishes a version twice: the publish step skips a version the registry already holds from the same archive, and fails when it holds a different one.
"Re-run failed jobs" publishes the archives the first attempt checked.
"Re-run all jobs" builds and packs the commit again, and the "Build and test" workflow checks that a second build of a commit packs byte-identical archives, so a rerun of a release that was published passes without publishing anything.

## Contributing

Report bugs and ideas in this repository's issues; pull requests come from the maintainers.
[Noldova's contributing guide](https://github.com/noldova-com/.github/blob/main/CONTRIBUTING.md) and [security policy](https://github.com/noldova-com/.github/blob/main/SECURITY.md) apply here.

## License

MIT; see [LICENSE](LICENSE).
