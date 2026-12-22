# Tools architecture

**Scope:** The packages' boundaries and the code rules only this repository has, on top of the organization's [standards](https://github.com/noldova-com/.github/blob/main/standards/AGENTS.md)

Noldova's [standards](https://github.com/noldova-com/.github/blob/main/standards/AGENTS.md) apply here in full.
This document holds only what is this repository's own; a rule here that is stricter than a standard says so.

## 1. Packages

| Package | Owns |
|---|---|
| `@noldova/tools.pipelines` | The steps that work the same on any pipeline host: building, packing and testing a repository's packages as its `build.json` lists them, git checks of the commit and its version, checks of the packed archives, npm publishing and the wait until the registry serves a version, keeping a registry's newest versions, versions, and the command-line base the steps share |
| `@noldova/tools.pipelines.github` | Running those steps on GitHub Actions: the command line a workflow calls, reading GitHub's environment, tags and GitHub Packages' versions through GitHub's REST API, and GitHub's annotations |

- `tools.pipelines.github` depends on `tools.pipelines`, never the reverse.
- `tools.pipelines` names no pipeline host.
  What a step needs from the host, such as where it runs, how a tag is made or how a registry's version is deleted, it asks through an interface it declares and the host's package implements.
- Another host gets its own package beside GitHub's, built on the same steps.
- Neither package names a product or a repository that uses it.
  What differs between repositories, such as their packages and where their version is kept, comes in as settings.

## 2. Running in a pipeline

- The packages pin their runtime dependencies. The only one outside Noldova is `typescript` at exactly 6.0.3.
  The maintainer approved this exception because the repositories already build with TypeScript and this version has no runtime dependencies or install scripts.
  Every job that installs the tool, including release jobs, installs the compiler. Only the shapes step loads it.
- `@noldova/tools.pipelines.github` pins each `@noldova/context.*` package that `@noldova/tools.pipelines` pins, at the same version, `@noldova/context.core` among them.
  A job installs the tool into a fresh folder, where npm places the tool's own dependencies first; so the context packages' peer ranges take those copies rather than a newer context, and one `@noldova/context.core` loads.
- The maintainer approved the npm alias `typescript6` for `npm:typescript@6.0.3` in `@noldova/tools.pipelines` and in the checkout so the build can keep TypeScript 7.
  The shapes step needs the TypeScript 6 compiler API to resolve contextual types and symbols using the checked repository's declarations.
  Reimplementing that resolution would duplicate the compiler and risk flagging options passed to outside libraries.
- Each step checks before it acts.
  When a check fails, the step stops with a message that says what is wrong and exits with code 1, without a stack trace.
  A check is for what a person sets, such as the version and the commit a release is given; a fault, such as git failing to start or a file every build reads being malformed, throws and ends the run with its stack trace.
- No step overwrites a published version.
  Only the prune step deletes one, and only on GitHub Packages: the release versions older than the newest it keeps that no repository's lock file holds.
  A version on npm's registry is never deleted.
- Only the dependents step writes to other repositories: its own branch, `pipelines/update-<repository>`, and the issue and pull request that propose it, never their default branch.
  It may also start a repository's own `relock.yml`, whose relock step changes only that run's checkout and writes its result to a file, never to a repository.
