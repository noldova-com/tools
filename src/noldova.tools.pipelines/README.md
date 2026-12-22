# @noldova/tools.pipelines

The steps of a build and release pipeline that work the same on any host.
This version holds the version model the steps share, the command-line base a host builds its command line on, and the steps: `source`, `archive`, `publish`, `nightly`, `prune`, `tag`, `toolchain`, `line-endings`, `unchanged`, `shapes`, `reproducible`, `dependents`, `pins`, and `installed`, `build` and `test`, which build and test a repository's packages.

## Install

```bash
npm install @noldova/tools.pipelines
```

## Use

### Versions

`Version` reads, compares and writes releases of the form `major.minor.patch` and nightly versions of the form `major.minor.patch-nightly.YYYYMMDD`.

```ts
import { Version } from "@noldova/tools.pipelines";

const current = Version.parse("0.0.3");
const next = new Version(current.major, current.minor, current.patch + 1);

next.toString(); // "0.0.4"
next.compareTo(current); // 1

const nightly = new Version(next.major, next.minor, next.patch, "20261101");

nightly.toString(); // "0.0.4-nightly.20261101"
nightly.compareTo(next); // -1, a nightly version comes before its release

Version.validate("0.0.4x"); // "\"0.0.4x\" is not a version: …", for a text from outside the program
```

`Version.parse` and the constructor throw `VersionException` for a text or a part that isn't a version.

### Steps and the command line

A step returns a `StepResult`: it succeeded, or it failed, each with the message a pipeline's log shows.
A failed check is a result, never an exception; the package throws only when something else goes wrong, such as git failing to start, and its exceptions extend `PipelineException`.

`CommandLine` runs the step its first value names, writes the step's message through the host's `IStepOutput`, and gives the exit code: `0` when the step succeeded, `1` when it failed or no step has that name.

```ts
import { CommandLine, Git, ProcessRunner, SourceStep } from "@noldova/tools.pipelines";

const git = new Git(new ProcessRunner(), process.cwd());
const commandLine = new CommandLine("pipelines", [new SourceStep(git)], {
  writeProgress: message => console.log(message),
  writeProgressStart: message => process.stdout.write(message),
  writeSuccess: message => console.log(message),
  writeFailure: message => console.error(message)
});

process.exitCode = await commandLine.runAsync(process.argv.slice(2));
```

### The source step

`source <version> <commit>` succeeds only when:

- the version is a version and the commit is its full id, 40 lowercase hexadecimal digits;
- the clone holds the commit, and the commit is on `origin/main`, which the clone has fetched with its history;
- the commit holds `version.json` at its root, and its `version` is that version, such as `{ "version": "0.0.4" }`.

Otherwise it fails with the first thing that is wrong, such as `Commit 225059f… is not on origin/main.` or `version.json at commit 225059f… holds 0.0.3, not 0.0.4.`
A `version.json` that isn't a JSON object with a `version` text makes the step throw `JsonException`, from `@noldova/context.json`.

### The archive step

`archive <folder> <version> <commit> <scope>` checks the archives a build packed with `npm pack`, before anything is published.
The packages it expects are the commit's `package.json` files under `src/`, outside `tests/` folders, that aren't `"private": true`.
It succeeds only when:

- the version is a version, the commit is its full id, and the scope is `@` and a lowercase name, such as `@noldova`;
- the checkout is at the commit;
- no packages it expects depend on each other in a cycle, through `dependencies` or `peerDependencies`, since the publish step publishes each package after those it depends on;
- the folder holds one archive for each package at the version, named as `npm pack` names it, such as `noldova-tools.pipelines-0.0.4.tgz`, and nothing else;
- each archive's `package/package.json` has the package's name, inside the scope, the version, and the commit as its `gitHead`, isn't `"private": true`, has a `license`, lists any other expected package under `dependencies` at exactly the version, and lists any under `peerDependencies` in the range from the version to the next minor one, such as `>=0.0.9 <0.1.0`, as a package that takes its siblings as peers names them;
- each archive holds `package/LICENSE`, and no file of a kind that holds credentials: `.npmrc`, `.netrc`, `.env` or `.env.<name>`, `id_rsa`, `id_dsa`, `id_ecdsa`, `id_ed25519`, or a name ending in `.pem`, `.key`, `.p12` or `.pfx`, such as `.key` itself, in any folder and whatever its case;
- each archive holds every file the build copies into its package, as a file with the same bytes as its source, and neither the copy nor its source is a symbolic link or under one.

The step asks the build for those copies with `npm run build --silent -- --list-copies`, in the folder the `Npm` it's given works in, the checkout's root.
The build script prints one line for each copy, with tabs between its source's path from the checkout's root, the package's name, and its path inside the package, such as `LICENSE`, `@noldova/tools.pipelines` and `LICENSE`, with `/` between a path's parts, then `end of copies` as its last line, also when it copies nothing; it builds nothing.
Every build the step checks must answer `--list-copies` so before the build's release or CI moves to this version of the step: a build that doesn't fails the step.

```ts
import { ArchiveStep, CommandLine, Git, Npm, ProcessRunner, SourceStep, Tar } from "@noldova/tools.pipelines";

const processRunner = new ProcessRunner();
const git = new Git(processRunner, process.cwd());
const commandLine = new CommandLine("pipelines", [new SourceStep(git), new ArchiveStep(git, new Tar(processRunner), new Npm(processRunner, process.cwd()))], {
  writeProgress: message => console.log(message),
  writeProgressStart: message => process.stdout.write(message),
  writeSuccess: message => console.log(message),
  writeFailure: message => console.error(message)
});

process.exitCode = await commandLine.runAsync(["archive", "archives", "0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8", "@noldova"]);
```

A wrong value, a checkout at another commit or a missing folder fails with that one message.
Otherwise the step fails with one line for each problem it finds with the archives, such as `archives has no noldova-tools.pipelines-0.0.4.tgz.` or `noldova-tools.pipelines-0.0.4.tgz: its version is 0.0.3, not 0.0.4.`
It reads each manifest and lists each archive's files with the `tar` program, which must be on the `PATH`; an archive `tar` can't read or list is one of those lines, with `tar`'s exit code and message.
When the archives pass, the step checks the copies, extracting each archive with `tar` into a new temporary folder that it removes after, and adds one line, such as `Each of the 2 files the build copies in matches its source.`; it fails with npm's exit code and message when the build can't list its copies, and when its output doesn't end with `end of copies`; otherwise with one line for each copy the build lists that isn't three fields, has a path that isn't inside its folder or a package without an archive, a source that is a symbolic link or under one or isn't a file, an archive `tar` can't extract, and a copy an archive lacks, holds as a symbolic link, under one or as a folder, or holds with other bytes.
A `package.json`, in an archive or under `src/`, makes the step throw `JsonException` if it isn't a JSON object, lacks a `name` or `version` text where the step needs one, has a `gitHead` or a `license` that isn't a text, or has a `private` that isn't `true` or `false` or `dependencies` or `peerDependencies` that aren't an object of texts.

### The publish step

`publish <folder> <version> <commit> <scope> <registry> <access>` publishes the archives the archive step checks, with the `npm` program, which must be on the `PATH` as an executable, as it is on Linux and macOS.
The registry is an `https` URL without credentials, a query or a fragment, such as `https://registry.npmjs.org/`, and the access is `public` or `restricted`.
A release is published under the `latest` dist-tag, and a nightly version under `nightly`; a nightly version must be newer than both.
The step passes no token: `npm` takes its credentials from its own configuration, such as the environment a pipeline sets up.

```ts
import { ArchiveStep, CommandLine, Git, Npm, ProcessRunner, PublishStep, Tar } from "@noldova/tools.pipelines";

const processRunner = new ProcessRunner();
const archiveStep = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
const commandLine = new CommandLine("pipelines", [archiveStep, new PublishStep(archiveStep, new Npm(processRunner, process.cwd()))], {
  writeProgress: message => console.log(message),
  writeProgressStart: message => process.stdout.write(message),
  writeSuccess: message => console.log(message),
  writeFailure: message => console.error(message)
});

process.exitCode = await commandLine.runAsync(["publish", "archives", "0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8", "@noldova", "https://registry.npmjs.org/", "public"]);
```

The step:

1. runs the archive step's checks, except the build's copies, and fails with their message when they fail;
2. asks the registry about each package, and fails, publishing nothing, with one line for each version it already has from another archive and each version that isn't newer than the version a tag it must pass points to; a version it already has from the same archive is skipped;
3. publishes the rest, each time the first package by name whose dependencies, through `dependencies` or `peerDependencies`, are published, runs a publish that fails on `TLOG_CREATE_ENTRY_ERROR` again, up to four attempts, 30, 60 and 90 seconds apart, since a provenance publish writes to Sigstore's transparency log before it uploads anything, and stops at the first publish that still fails, whose line leaves out the archive's file listing, npm's `npm notice` lines from `Tarball Contents` through `total files`, and its empty `npm notice` lines, so that npm's error shows within an annotation's length, while its other notices stay, so no package that depends on it is published;
4. waits until the registry serves each version it published with the same archive, up to 10 minutes, asking every 10 seconds, also after a failed publish, so a rerun skips the versions already published.

It succeeds with one line for each package, such as `@noldova/tools.pipelines@0.0.4 published.`, and otherwise fails with one line for each problem.
A failed `npm` call is one of those lines, with `npm`'s exit code and message, and without the credentials, query or fragment of any URL in it; `npm` failing to start throws `ProcessException`.

### The nightly step

`nightly <commit> <registry>` works out a nightly build's version, which the later steps take, and prints it alone, such as `0.0.5-nightly.20261102`: the release in `version.json` at the commit with one more patch, and the UTC date.
The commit must be on `origin/main`, and the registry is as the publish step takes it.

```ts
import { ArchiveStep, CommandLine, Git, NightlyStep, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";

const processRunner = new ProcessRunner();
const git = new Git(processRunner, process.cwd());
const npm = new Npm(processRunner, process.cwd());
const nightlyStep = new NightlyStep(git, new ArchiveStep(git, new Tar(processRunner), npm), npm);
const commandLine = new CommandLine("pipelines", [nightlyStep], {
  writeProgress: message => console.log(message),
  writeProgressStart: message => process.stdout.write(message),
  writeSuccess: message => console.log(message),
  writeFailure: message => console.error(message)
});

process.exitCode = await commandLine.runAsync(["nightly", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8", "https://registry.npmjs.org/"]);
```

The step prints nothing when the last nightly version of every package the archive step expects has the commit as its `gitHead`, or is from the same UTC date, so a pipeline skips the build when the output is empty.
It fails with one line naming the packages when only some have a nightly version from that date, and with `npm`'s exit code and message for a read of the registry that fails.

### The prune step

`prune <version> <commit> <scope> <registry> <keep-versions>` runs after a release on a registry that keeps only its newest versions: it deletes each package's older release versions, keeping the newest `<keep-versions>`, a whole number above 0, and every version a repository's lock file still holds, so that repository's `npm ci` keeps working.
It lists and deletes versions, and reads the lock files, through the host's `IRegistryHost`, which a host's package implements for its own registry, and runs only on that registry; it refuses npm's public registry whatever the host names, so a version published there stays.
Since the step deletes, a pipeline runs it only in a release whose publish an environment's reviewers approve.

```ts
import { ArchiveStep, Git, type IRegistryHost, Npm, ProcessRunner, PruneStep, Tar } from "@noldova/tools.pipelines";

const processRunner = new ProcessRunner();
const git = new Git(processRunner, process.cwd());
const versions = new Set(["0.0.2", "0.0.3", "0.0.4"]);
const host: IRegistryHost = {
  registry: "https://npm.pkg.github.com/",
  readVersionsAsync: async () => [...versions],
  deleteVersionAsync: async (packageName, version) => versions.delete(version),
  readLockFilesAsync: async () => new Map([["app/package-lock.json", JSON.stringify({ packages: { "node_modules/@noldova/a": { version: "0.0.3" } } })]])
};
const step = new PruneStep(git, new ArchiveStep(git, new Tar(processRunner), new Npm(processRunner, process.cwd())), host);
const result = await step.runAsync(["0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8", "@noldova", "https://npm.pkg.github.com/", "1"]);
result.message; // "@noldova/a@0.0.3 kept, since app/package-lock.json locks it.\n@noldova/a@0.0.2 deleted." when the commit holds only @noldova/a
```

- It fails, asking the registry nothing, unless the version is a release version, the commit is its full id and in the clone, the scope holds every package the archive step expects at the commit, the registry is the host's and not npm's, and the number to keep is one.
- It lists every package's versions before it deletes any, and fails, deleting nothing, with one line for each package whose versions the host can't list and each whose newest release version isn't the version.
- When a package has more release versions than it keeps, it reads the host's lock files first, and fails, deleting nothing, when the host can't read them all or one has no `packages` object, as the lock files of npm 7 and later have.
- It keeps each of those versions that a lock file holds under a `node_modules/` path, by the folder's name or the entry's `name` for an alias, with a line naming the lock files.
- It deletes the others, with one line for each, and succeeds with one line saying nothing is deleted when no package has more; a version another run deleted first is reported, not a failure.
- It stops at the first delete that fails, with the lines before it and the host's answer, or a line naming the version with the error's message when the delete rejects, such as for a lost connection.
- It counts and deletes only release versions: a nightly version, or any other version, stays.

### The tag step

`tag <version> <commit>` ends a release: it tags the released commit `v<version>`, such as `v0.0.4`.
It reads and creates the tag through the host's `ITagHost`, which a host's package implements, such as through the host's API.

```ts
import { type ITagHost, TagStep } from "@noldova/tools.pipelines";

const tags = new Map<string, string>();
const host: ITagHost = {
  readTagAsync: async tag => tags.get(tag) ?? "",
  createTagAsync: async (tag, commit) => tags.has(tag) ? false : (tags.set(tag, commit), true)
};
const result = await new TagStep(host).runAsync(["0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"]);
result.message; // "Tagged commit 225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8 as v0.0.4."
```

- It fails, before asking the host, unless the version is a release version and the commit is its full id; a nightly version gets no tag.
- It creates the tag when the host has none, and succeeds, such as `Tagged commit 225059f… as v0.0.4.`
- When the tag is already there, such as from a rerun or from another run that made it first, it succeeds if the tag points to the commit, and otherwise fails, naming both commits; it never moves or deletes a tag.
- A failed answer of the host is the step's result.

### The toolchain step

`toolchain <node-version> [<npm-version>]` checks that the Node.js running it is `<node-version>` and, when given, that `npm --version` prints `<npm-version>`; an empty npm version checks none.

```ts
import { Npm, ProcessRunner, ToolchainStep } from "@noldova/tools.pipelines";

const step = new ToolchainStep(new Npm(new ProcessRunner(), process.cwd()), process.version);
const result = await step.runAsync(["24.21.0", "11.19.0"]);
result.message; // "Node.js v24.21.0 and npm 11.19.0 run this step."
```

- Each version is exact, `major.minor.patch`; anything else, such as `24` or `v24.21.0`, fails before anything is read.
- It fails with one line for each version that differs, naming the version found, the one expected and the fix.

### The line-endings step

`line-endings` takes no values and checks the files the checkout tracks, in the working directory and the folders inside it.

```ts
import { Git, LineEndingsStep, ProcessRunner } from "@noldova/tools.pipelines";

const result = await new LineEndingsStep(new Git(new ProcessRunner(), process.cwd())).runAsync([]);
result.message; // ".gitattributes holds \"* text=auto eol=lf\", and the 12 tracked text files use LF line endings and end with exactly one newline."
```

- `.gitattributes` at the checkout's root holds the line `* text=auto eol=lf`.
- Every tracked text file's committed content uses LF line endings, and the file in the checkout ends with exactly one newline; a tracked file the checkout doesn't hold is a failure.
- It reads the files' ends from the checkout, so a pipeline runs it on a checkout as committed, before the build.
- It skips symbolic links, submodules, files git sees as binary and files `.gitattributes` marks `-text` or `binary`.
- It fails with one line for each thing that is wrong, naming the file and the fix, and fails when git lists no tracked file.

### The unchanged step

`unchanged` takes no values and checks that the checkout is as committed, such as after a build and its tests: `git status --porcelain` lists nothing.
It fails with each path git lists, changed, staged or untracked outside the ignored paths, and says to undo the change or ignore the output in `.gitignore`.

```ts
import { Git, ProcessRunner, UnchangedStep } from "@noldova/tools.pipelines";

const result = await new UnchangedStep(new Git(new ProcessRunner(), process.cwd())).runAsync([]);
result.message; // "The checkout has no changed or untracked file."
```

### The shapes step

`shapes <base> <head>` takes two full commit IDs available in the checkout.
For a pull request's merge commit, use its first parent as the base.
For a branch head, use the merge base of the target branch and the head, as printed by `git merge-base origin/main HEAD` when targeting main.
Run it at the head commit with the working files as committed and the repository’s dependencies installed for their declarations.
The step uses its own TypeScript 6.0.3 and fails if either commit is missing or the checkout has a different head.
A syntax error reports the file, line and TypeScript diagnostic code. A syntax error in an installed package’s declaration also names the package.

The step reads Git's zero-context diff and checks added or replaced lines in JavaScript and TypeScript files.
It reports a path, a one-based line and a suggested change for each finding.
Declarations in unchanged lines, including lines Git recognizes as moved with a renamed file, stay out of the report.

- Use named classes for anonymous object and tuple types. At a wire boundary, the check allows annotations and type assertions on `JSON.parse` results, including nested records and arrays.
- Move file-level function declarations and variables initialized with functions into the class that owns the behavior. Nested test functions stay in review.
- Construct a named implementation when an object literal has a contextual interface declared inside the repository. The check resolves sibling `@noldova/*` packages through `src/noldova.*/src/api/index.d.ts` and leaves external options and interfaces ending in `Json` alone.
- For inferred returns the check recognizes records returned by a block-bodied array `map` callback into a local variable whose uses only read fields. A record passed on as a whole stays in review.

The compiler reads the working tree. The check cannot prove every wire boundary or every inferred return and does not replace review.
A repository using TypeScript 7 can run the check as long as the pinned parser can read the source and declarations.

### The reproducible step

`reproducible <folder>` runs after the build, in the checkout, and checks that a second build of the same commit packs the same archives, so that rerunning a release publishes nothing new.

```ts
import { Git, Npm, ProcessRunner, ReproducibleStep } from "@noldova/tools.pipelines";

const processRunner = new ProcessRunner();
const step = new ReproducibleStep(new Git(processRunner, process.cwd()), new Npm(processRunner, process.cwd()));
const result = await step.runAsync(["_packages"]);
result.message; // "A second build of commit 225059f…, in another folder, packed the same 2 archives byte for byte: …"
```

- It adds a worktree of the checkout's commit in a new temporary folder, runs `npm run build` there, and compares the `.tgz` archives in `<folder>`, a path from the checkout's root, with those in the worktree's.
- It succeeds listing each archive with its SHA-512, and fails with one line for each archive that differs or is in only one build.
- It fails when `<folder>` is missing or holds no archive, and when the second build fails, with npm's exit code and error output.
- It removes the worktree and its folder whether it succeeds or fails.
- It makes its temporary folder in the root its constructor is given, or in `os.tmpdir()`; give a root the pipeline host empties after each job, so a cancelled run leaves nothing behind.
- `<folder>` must be inside the checkout: an absolute path, `..` or the checkout itself fails.

### The dependents step

`dependents <version> <commit>` runs after a release, in a checkout of the released commit, and proposes the release to every repository that pins its packages exactly at an older version.
It lists, checks out, pushes to and proposes in the repositories through the host's `IUpdateHost`, which a host's package implements, such as through the host's API.

```ts
import { ArchiveStep, DependentsStep, Git, type IUpdateHost, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";

declare const host: IUpdateHost;
const processRunner = new ProcessRunner();
const archiveStep = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
const step = new DependentsStep(archiveStep, host, processRunner, new Npm(processRunner, process.cwd()));
const result = await step.runAsync(["0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"]);
result.message; // "Looked for exact pins of @noldova/a, @noldova/b older than 0.0.4 in 2 repositories: …"
```

- It fails, before asking the host, unless the version is a release version and the commit is its full id; a nightly version moves nothing.
- It reads the packages the commit releases as the archive step does, and checks out each repository the host lists into a new temporary folder.
- It reads what each released package depends on and needs as a peer from the package as the registry serves it at the release, with `npm view <package>@<version> --json --prefer-online`, on the registry the package's `publishConfig.registry` names, or else the one npm is configured with, since a published package can take as a peer range what its source pins exactly.
  While the registry answers that it doesn't have the version yet, it asks again, up to 6 times, 10 seconds apart, and then fails naming the package and version, before changing any repository; another failure fails at once, with `npm`'s exit code and message.
- In each tracked `package.json`, it moves every value that names one of those packages at an exact version older than the release, such as `"0.0.3"`; a range, such as `"^0.0.3"`, and a newer or equal version stay, but for Noldova Desktop's range, below.
- A repository's own peer range on a released package moves with its pins, since its checks need a peer on a package it pins to start at the pin: in each tracked `package.json`'s `peerDependencies`, a range of the form `>=<lowest> <refused>` whose lowest version is older than the release starts at the release and keeps its refused version, such as `>=0.0.8 <0.1.0`, which becomes `>=0.0.10 <0.1.0`; the description lists each range it moved as it lists the pins. A range that refuses the release leaves the repository at its pins, and names the range and its file, as for an outside peer below: a `>=<lowest> <refused>` range whose refused version is at or below the release, or a `^`, `~` or `<` range of a plain version whose upper end, as npm reads it, is. A `^` or `~` range that takes the release, such as `"~0.0.9"` for 0.0.10, and a range outside `peerDependencies` stay.
- When a released package needs another package as a peer at an exact version, it also moves the repository's exact pins of that package when older, and the description names the released package that needs each.
- When a released package depends on an outside package at an exact version, it moves the repository's exact pins of that package to that version when older, so the lock holds one copy, and the description names the released package that depends on it; a newer pin leaves the repository at its pins. That version also counts as moved when the repository doesn't pin the package, so a pinned package that needs another version of it as a peer is followed below.
- When a released package accepts an outside package as a peer in a range of the form `>=<lowest> <refused>`, such as `>=0.0.8 <0.1.0`, it moves the repository's exact pins of that package older than the lowest version to it, and the description names the released package; a pin at or above the refused version leaves the repository at its pins. The first released package to name an outside package decides its version, exact peers first, then dependencies, then peer ranges.
- A repository's own peer range of an outside package that a released package needs or accepts as a peer follows that version: in each tracked `package.json`'s `peerDependencies`, a range of the form `>=<lowest> <refused>` whose lowest version is older than that version starts at it and keeps its refused version, such as a module window part's `@angular/core` peer `>=22.2.6 <23.0.0`, which becomes `>=22.3.0 <23.0.0` when the released `@noldova/desktop.window` needs `@angular/core` 22.3.0 as a peer; the description lists each range it moved as it lists the pins, and names the released package. A range already at or above that version stays, and so does a range of another form, which isn't raised; but a range that refuses that version leaves the repository at its pins, and names the range and its file: a `>=<lowest> <refused>` range whose refused version is at or below it, or a `^`, `~` or `<` range of a plain version whose upper end, as npm reads it, is: `^` the next major, or below 1.0 the next minor, or below 0.1 the next patch, `~` the next minor, `<` the version itself. A version a released package only depends on gets its own copy in the lock, so it moves no peer range.
- It moves and checks an outside package one lock folder at a time, a folder with a tracked `package-lock.json` together with the tracked `package.json` files whose nearest such folder, at or above them, it is, and only in a folder that installs a released package that names it: one whose pins move in the folder's manifests, or one the folder's lock holds before the relock.
  A released package names an outside package when it takes it as a dependency or a peer, or reaches, through its own dependencies and peers, another released package that does, so a dependent that installs `@noldova/desktop.runtime` takes what a newly reached `@noldova/desktop.window` needs although its lock has never held it.
  A dependency of a released package a folder never installs, such as `@noldova/desktop.build`'s exact `typescript` beside the root of a repository whose end-to-end app alone takes `@noldova/desktop.build`, can't reach that folder's tree, so it neither moves the folder's pins nor leaves the repository at them.
- Then it follows the moved packages through the registries the repository's own npm configuration names, with `npm view` and without the host's credential variables, until nothing more moves: an exact pin, as a dependency or a dev dependency, older than the exact peer, optional or not, that a moved package's new version needs moves to that version; an exact pin whose version needs a moved package as a peer at another exact version moves to its first later version whose exact peers are the moved versions. The description names, for each, the package that required it. When a pin is newer than an exact peer a moved package needs, a moved package needs another at a version other than the one it moved to, or no later version of such a pin needs the moved versions, it leaves the repository as it is and names each such pin. Pins the moved packages don't force stay where they are, and so do the pins of the repository's own packages, which its own next release moves.
- Before it relocks, it leaves a repository as it is when any tracked `package-lock.json` holds another package that needs one of the moved packages, as a peer, at another exact version, and names each such package and the version it needs; npm couldn't install the moved pins until that package accepts them.
  A package the lock resolves from a `file:` archive and one of the repository's own tracked `package.json` files names, such as an app's lock of the repository's own built package, is checked, here and after the relock, by the exact peers of each such `package.json` as the step left them, not by its locked entry, since its next archive takes them.
- A lock folder whose `package.json` pins exactly a package one of the repository's own tracked `package.json` files names, while its lock holds no entry for it, as when the repository locks its own unpublished packages from its built archives, is relocked without asking a registry for that package: it, and each own package its manifest reaches by dependency or optional dependency, resolves from a stand-in archive that holds only a manifest with the tracked manifest's dependencies and optional dependencies on other packages and no peers, so npm installs no peer for an own package, as a lock made with `--legacy-peer-deps` holds none, which the folder's `package.json` names while npm runs and gives back after; the lock then leaves out every entry at or under an own package, and its root entry keeps the folder's pins, and the pull request names each such lock file. When more than one tracked `package.json` names such a package, or when that relock drops an entry the old lock marks as a peer and no moved package's locked entry names, as when the repository locks its own packages with their peers, it leaves the repository as it is and names them.
- After, it leaves the repository as it is, without chasing further, when a relocked lock file still holds a package whose exact peer differs from the version it locks, or holds a moved package at another version under the `node_modules` of a package one of that lock folder's own tracked `package.json` files names, or of one of its own folders, a second copy, and names each.
  A second copy under a package only a dependency brings is kept: npm nests a copy only for a parent whose range excludes the hoisted version, and the repository can move a parent the lock folder's own manifests name, but not one a released package brings or one only another lock folder names, whose pin doesn't reach this tree, such as `app-builder-lib`, which takes `resedit` 1 beside the `resedit` 3 of `@noldova/desktop.build`, whose own lock holds the same two copies.
- When it moved any, it relocks every tracked `package-lock.json`: it removes from the file the entries of the moved packages, the entries nested under them and the entries that depend on them, by dependency, optional dependency or peer, keeps every other entry at its locked version unless a package npm resolves again needs it to change, and lets `npm install --package-lock-only --ignore-scripts` resolve what it removed, so a package the old lock keeps at an older version, with that version's exact peers, can't hold the moved pins back; it runs without the host's credential variables and, on Linux and macOS, stops an npm run longer than 5 minutes, which fails that repository; it then commits, pushes the branch `pipelines/update-<source>` and proposes it with the moved pins and the release's notes; a repository that pins none is left as it is, and so is one with no commits yet, which it reports as pinning none without asking whether it relocks itself.
- A module's manifest names other modules by id: when the commit releases modules, by the `id` of each `module.json` under `src/` outside `tests/` folders, it moves in each tracked `module.json` every entry of `dependencies` and `optionalDependencies` that names one of them at an exact version older than the release, and lists each move in the description as it lists the pins; a range and a newer or equal version stay. It does so only in a repository whose `package.json` pins moved, whether it relocked the repository or the repository relocked itself.
- A module names the Noldova Desktop versions it accepts as a range, `>=<lowest version> <first version refused>`, whose lowest version is its exact pin of Noldova Desktop's packages: when the commit releases `@noldova/desktop.runtime`, in a repository whose `package.json` pins moved, it writes `>=<version> <next version that may break modules>`, the next minor below 1.0 and the next major from 1.0, in place of each range of that form whose lowest version is older than the release, in each tracked `module.json`'s `noldovaDesktop` and, before it relocks, in each tracked `package.json`'s value for a released package, such as a module package's peer; it lists each move in the description as it lists the pins, and another form, such as `"^0.0.3"` for 0.0.3, and a range at or above the release stay, but a `package.json` peer range of another form that refuses the release leaves the repository at its pins, as above.
- When the branch exists, it replaces it only while the branch is at a commit of its own, with its title and the same committer; a branch with anyone else's commit is left as it is, and that repository fails, so nobody's work is lost.
  A branch of its own whose title names a newer version is left as it is too, and reported, so a rerun of an older release's step keeps the newer proposal.
- A repository that moved any pins fails, before it relocks, when a tracked `package.json` doesn't hold a JSON object, or a tracked `package-lock.json` has no tracked `package.json` beside it.
- It succeeds with one line for each repository. A repository it leaves at its pins, for any reason above, fails, as does an error in one repository, such as git failing, which is that repository's line; the step then fails, after trying every other repository, and its message starts by saying the released packages are published and how many repositories are left at their pins, so a failed step reads as dependents to move, not a failed release, followed by every repository's line.
- Given an output, it writes each repository's line there instead, as a success or a failure, as soon as that repository is done, so a run stopped partway still shows the repositories it finished; its result's message is then only the summary, and, when any repository is left at its pins, the line saying the packages are published and the lines of those left.
- It removes its temporary folder whether it succeeds or fails, and makes it in the root its constructor is given, or in `os.tmpdir()`.
- It first checks out every repository and asks the host's `startRelockAsync` whether each relocks itself, giving the checkout's head commit and the release as a request: the source, the version, the commit, the released packages and the outside packages they pin, each with its version, the reason the description gives, the range or exact version the released package accepts and the released packages that name it, which an older request leaves out and the relock then treats as installed; the host starts each such relock, so they run together. Then it finishes the repositories in order.
  When the host answered `null`, it moves and relocks in the checkout as above.
  Otherwise it reads with the host's `readRelockAsync` what the repository's relock step wrote: a repository's line, which becomes that repository's line, except that a line written as a success by an older relock step, one that also reports a repository left at its pins as a success, fails, since the step can't tell whether the pins moved; or the commit it ran at, the moved pins, the lock lines and the files that changed, which it writes into the checkout, each one a tracked `package.json` or `package-lock.json`, before it commits, pushes and proposes as above; a file that is neither, a relock of another commit than the checkout's, and a failure the host answers fail that repository.

### The relock step

`relock <repository> <request> <result file> [<lock file>=<npm script>...]` runs in a dependent's own checkout, at the commit the dependents step names, after the dependent prepared it as its own build does, such as installing and building its packages.
It moves the pins and relocks as the dependents step does in its checkout, with the dependent's own npm configuration and credentials, and writes the result to the file, without committing or pushing anything.

```ts
import { Npm, ProcessRunner, RelockStep } from "@noldova/tools.pipelines";

const processRunner = new ProcessRunner();
const step = new RelockStep(processRunner, new Npm(processRunner, process.cwd()), process.cwd());
const result = await step.runAsync(["noldova-com/example", request, "relock.json", "app/package-lock.json=lock:app"]);
result.message; // "noldova-com/example: moved 2 pins and wrote the 4 files that changed into the result."
```

- `<repository>` is the dependent's full name, which starts each line; `<request>` is the release as the dependents step sends it.
- Each `<lock file>=<npm script>` relocks that tracked lock file with `npm run <npm script>` at the checkout's root instead, after its moved entries are removed as above and every other lock file is relocked, for a lock the repository makes its own way, such as one that takes the repository's own packages from its build; such a lock skips the stand-in archives. A script name is letters, digits and `:`, `.`, `_` and `-`; a lock file named twice, or a value without both parts, fails the step before it changes anything, and so does a wrong number of values.
- The result file holds JSON: the repository's line and whether it succeeded, when the repository is left as it is or fails, or the checkout's head commit, the moved pins, the lock lines and the text of each tracked `package.json` and `package-lock.json` that changed. A lock script for a lock file the repository doesn't track, a tracked `package.json` that doesn't hold a JSON object, a lock file no script relocks with no tracked `package.json` beside it, a failed lock or script run, and an error, such as npm failing, are a failed line in the file, and a failed script's line carries its standard error, or the last 10 lines of its standard output when standard error is empty; the step itself still succeeds, so the release's dependents step reports them.

### The pins step

`pins <version> <commit>` runs after a shared repository of workflows tags `v<version>` at the commit, in a clone that holds the commit, and proposes the tag to every repository that pins its workflows at an older version.
It works through the host's `IUpdateHost`, as the dependents step does.

```ts
import { Git, type IUpdateHost, PinsStep, ProcessRunner } from "@noldova/tools.pipelines";

declare const host: IUpdateHost;
const processRunner = new ProcessRunner();
const step = new PinsStep(new Git(processRunner, process.cwd()), host, processRunner);
const result = await step.runAsync(["1.2.0", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"]);
result.message; // "Looked for pins on .github's workflows older than v1.2.0 in 2 repositories: …"
```

- It fails, before asking the host, unless the version is a release version and the commit is its full id.
- It reads the outside actions the commit's `.github/workflows` pin as `uses: <action>@<commit> # v<version>`, keeping the highest version of each.
- In each repository's tracked `.github/workflows/*.yml` and `*.yaml`, it moves each `uses: <owner>/<source>/<path>@<commit>`, with that repository's owner, to the new commit and `# v<version>` when its version comment is older within the same major version, or is missing and its commit is in the tagged commit's history; a pin a major version behind, or with no version and a commit the tag doesn't hold, stays, and the repository's line and the proposal name it.
- A pin with no version is checked against the clone the step runs in, so that clone needs the shared repository's whole history, such as `fetch-depth: 0`; a commit the clone doesn't hold stays.
- It moves each outside action pinned at an older version than the shared repository's to the shared one's commit and version, and the proposal lists apart those that move to a new major version, except in a repository with a tracked `.github/dependabot.yml` or `.github/dependabot.yaml`, whose outside actions Dependabot moves.
- When it moved any, it commits, pushes the branch `pipelines/pins-<source>` and proposes it with the moved and the left pins and the release's notes; the branch, the lines, the output and the temporary folder work as in the dependents step.

The declaration file `api/index.d.ts` documents every member with its contract and examples.

### Building and testing a repository

The `installed`, `build`, `test` and `timing` steps build, pack, test and time the packages of a repository, so every repository runs the same build.
A repository lists its packages, in the order they build, in `build.json` at its root:

```json
{
  "scope": "@noldova",
  "testTimeoutMilliseconds": 30000,
  "packages": [
    { "name": "noldova.example" },
    { "name": "noldova.example.parsers", "path": "parsers/noldova.example.parsers", "pre": "src/parsers/noldova.example.parsers/scripts/verify.ts" }
  ]
}
```

- `scope` is the npm scope the packages publish under, `@noldova` when omitted.
- `testTimeoutMilliseconds` is the suite's hang limit, a positive whole number of milliseconds, which the `test` and `timing` steps require: at least three times the slowest test on any target, as the test step's slowest tests show it in the repository's runs, with that measurement in its README's Checks. A test that reaches it fails, named with what it waited for.
- `name` is the package's folder name: `noldova.` and segments of lowercase letters and digits joined by dots, with no hyphen, so a several-word segment joins its words with nothing between them, such as `noldova.example.filewatcher`; the package's npm name is the scope, `/` and the name after `noldova.`, such as `@noldova/example`.
- `path` is the package's folder under `src/`, whose last segment is the name; it is the name when omitted.
- `pre`, `compile` and `post` are optional scripts, paths inside the checkout that Node.js runs with the package's source folder and build folder as its values: `pre` before the compile, `compile` instead of the TypeScript compile, and `post` after it.

Each package's folder holds `package.json`, with `__VERSION__` wherever the version goes, `README.md`, and, for the TypeScript compile, `src/tsconfig.json`, whose output is `_build/packages/<name>`; it may hold `src/api/index.d.ts`, the package's declarations, `THIRD-PARTY-NOTICES.txt`, and `tests/tsconfig.json`, whose output is `_build/tests/<name>`.

A repository's `package.json` runs the steps through the package's `pipelines` command:

```json
"scripts": {
  "build": "(pipelines installed || npm ci --ignore-scripts) && pipelines build",
  "test": "pipelines test",
  "test:timing": "pipelines timing"
}
```

#### The installed step

`installed [<folder>]` succeeds, writing nothing, when `node_modules` holds what `package-lock.json` locks: every locked package at its version, address and integrity, but an optional one for another platform, and no other.
It checks the working directory, or the folder given, a path from it with its own `package-lock.json`, such as one that pins a build tool apart from the repository's packages.
The packages a `build.json` in that folder names are left out, since the build installs them.
It fails when `node_modules` is missing or differs, so the script above runs `npm ci --ignore-scripts` only after a clone or a change to the lock file.
That failure is the answer the check exists for, not an error: it writes the difference and the command that installs as a plain line, and the host writes no error for it.
A folder without `package-lock.json` is an error, since no install can fix it.
The parentheses make the script run the same in a POSIX shell and in Windows' `cmd`, which reads `a || b && c` as `a || (b && c)`.

#### The build step

`build [--version <version>] [<package>...]` builds the packages, or the ones named, in `build.json`'s order.
For each, it writes `_build/packages/<name>` afresh: `package.json`, with the version for `__VERSION__` and the head commit as `gitHead`, the repository's `LICENSE`, and the package's `README.md`, `src/api/index.d.ts` as `api/index.d.ts` and `THIRD-PARTY-NOTICES.txt` it has; then it runs `pre`, compiles `src/tsconfig.json` or runs `compile`, runs `post`, packs the package into `_packages/`, and installs that archive, so the next package builds against it.
It writes `Building <package>...` as it starts a package, and ends the line with ` Done.` when it is built, or ` Failed.` before the error.
While it builds, the repository's `package.json` lists the archives already in `_packages/` of the packages it doesn't build, so an install keeps them.
It backs up `package.json` and `package-lock.json` in `_build/restore/` before it changes them and restores them when it ends; a build that was stopped before then leaves the backup, which the next build restores first.

- The version is `version.json`'s, or the one `--version` gives, such as a nightly `0.0.5-nightly.20261102`.
- It runs at the checkout's root, through an npm script, which sets the `npm_execpath` it packs and installs with.
- It fails with the first thing that is wrong, such as a missing `README.md` or what the compiler, a script or npm wrote.

`build --list-copies` lists each file the build copies into a package as `<source>\t<package>\t<file>` and ends with `end of copies`, which the archive step reads to check that each copy is the same as its source.

#### The test step

`test [--skip-test-details] [--skip-coverage-details] [<filter>...]` compiles each package's `tests/tsconfig.json`, runs the tests through the repository's `@noldova/context.testing` under `build.json`'s `testTimeoutMilliseconds`, with V8 coverage in `_build/coverage`, and requires complete coverage of the packages' `src/` folders.
The run writes each test's time to `_build/test-results.json`, and the step then prints the 10 slowest tests with their times, with or without `--skip-test-details`, and fails when it can't read them.
The slowest tests and the coverage report are read through the repository's own `@noldova/context.testing`, in processes that load no `@noldova/context` package of the tool's, so the step works whether the tool is installed with the repository's packages or in a folder of its own, as tools' `.pipelines` is.
It writes `Compiling the tests of <package>...` for each, and ends the line with ` Done.`, or ` Failed.` before the compiler's errors.

- Run the build first: the tests use the installed packages.
- A filter runs the tests that match a package, file, class, `ClassName.methodName` substring or exact `category:name` identity, and skips the coverage gate.
- `--skip-test-details` hides the passing tests' lines and `--skip-coverage-details` the fully covered files' rows; failures and totals always show.
- The tests, their times and the coverage report each run in a Node.js process of their own, so the repository's packages never load beside the step's.

#### The timing step

`timing` checks the test times, apart from the test step since its pass condition is a time, so it runs on a test machine rather than in CI.
Run it after the test step, which compiles the tests: it runs them three times without coverage, writes `Timing run <n> of 3...` for each, and judges each test file's time, the sum of its tests' durations, through the repository's `@noldova/context.testing`.
It fails a file whose median over the runs is over 2 seconds plus a margin of 50%, since a busy machine slows every file and the median of three runs drops one slow run but not a slower machine.
A file slower than that budget is listed in the repository's README, after the line `Test files slower than the timing check's budget:`, as a table row such as ``| `noldova.example/services/a.test.js` | 6900 ms |``; its median may exceed its own time by the same margin, and a listed file within the budget is named as stale, failing nothing.
A file over its time fails the step with `A test file is over its time.`; a run's times file that is missing or isn't test times, as from a `@noldova/context.testing` before 0.0.8, which writes none, fails it with `The test times were not read: …`, after the report has named the file.

## License

MIT; see `LICENSE`.
