/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Exception, type ExceptionOptions } from "@noldova/context.exceptions";
import type { JsonReader } from "@noldova/context.json";

/**
 * The abstract base of this package's exceptions; catch it to handle any of
 * them. A check that finds something wrong returns a failed
 * {@link StepResult} instead.
 */
export declare abstract class PipelineException extends Exception {
  /**
   * Initializes the message and the cause for a derived exception.
   *
   * @param message The complete explanation, kept as given.
   * @param options The failure that caused this one, as its `cause`.
   * Omitted, the exception has no cause.
   * @example
   * ```ts
   * import type { ExceptionOptions } from "@noldova/context.exceptions";
   * import { PipelineException } from "@noldova/tools.pipelines";
   *
   * class StepException extends PipelineException {
   *   public constructor(message: string, options?: ExceptionOptions) {
   *     super(message, options);
   *   }
   * }
   * const exception = new StepException("The step could not run.");
   * exception.name; // "StepException"
   * exception instanceof PipelineException; // true
   * ```
   */
  protected constructor(message: string, options?: ExceptionOptions);
}

/**
 * The exception that is thrown when a program cannot start, or when it ends
 * in a way that no check expects, such as git failing to read a file it
 * reported as present.
 */
export declare class ProcessException extends PipelineException {
  /**
   * The program that could not start or that failed, such as `"git"`.
   */
  public readonly program: string;

  /**
   * Creates the exception for a program.
   *
   * @param program The program that could not start or that failed.
   * @param message The complete explanation, kept as given, such as the
   * command that failed and what it wrote to its error output. Omitted, it is
   * `The program "<program>" failed.`
   * @param options The failure that caused this one, such as the error a
   * program that cannot start reports. Omitted, the exception has no cause.
   * @example
   * ```ts
   * import { ExceptionOptions } from "@noldova/context.exceptions";
   * import { PipelineException, ProcessException } from "@noldova/tools.pipelines";
   *
   * const exception = new ProcessException("git", "\"git\" could not start: spawn git ENOENT", new ExceptionOptions(new Error("spawn git ENOENT")));
   * exception.program; // "git"
   * exception.name; // "ProcessException"
   * exception instanceof PipelineException; // true
   * new ProcessException("git").message; // "The program \"git\" failed."
   * ```
   */
  public constructor(program: string, message?: string, options?: ExceptionOptions);
}

/**
 * The exception that is thrown when a repository's build cannot go on, such
 * as for a `build.json` that is not valid, a file a package needs that is
 * missing, or a compile, script, pack or install that fails; the build,
 * test and installed steps report its message as their failure.
 */
export declare class BuildException extends PipelineException {
  /**
   * Creates the exception with the explanation it reports.
   *
   * @param message The complete explanation, kept as given, such as which
   * file is missing or what the compiler wrote.
   * @param options The failure that caused this one, as its `cause`.
   * Omitted, the exception has no cause.
   * @example
   * ```ts
   * import { BuildException, PipelineException } from "@noldova/tools.pipelines";
   *
   * const exception = new BuildException("The checkout has no build.json, which names the packages to build.");
   * exception.name; // "BuildException"
   * exception instanceof PipelineException; // true
   * ```
   */
  public constructor(message: string, options?: ExceptionOptions);
}

/**
 * The exception that is thrown when a text is not a version, when a
 * version's part is not a whole number from 0 to `Number.MAX_SAFE_INTEGER`,
 * or when a nightly version's date is not a calendar date.
 */
export declare class VersionException extends PipelineException {
  /**
   * Creates the exception with the explanation it reports.
   *
   * @param message The complete explanation, kept as given, such as which
   * text was not a version and the form a version takes. Omitted, it is
   * `The text is not a version.`
   * @param options The failure that caused this one, as its `cause`.
   * Omitted, the exception has no cause.
   * @example
   * ```ts
   * import { PipelineException, VersionException } from "@noldova/tools.pipelines";
   *
   * const exception = new VersionException("\"1.4\" is not a version.");
   * exception.name; // "VersionException"
   * exception instanceof PipelineException; // true
   * new VersionException().message; // "The text is not a version."
   * ```
   */
  public constructor(message?: string, options?: ExceptionOptions);
}

/**
 * A version of the form `major.minor.patch`, each part a whole number from 0
 * to `Number.MAX_SAFE_INTEGER`, or a nightly version of the form
 * `major.minor.patch-nightly.YYYYMMDD`, which adds the date it was built. A
 * version never changes after it is created; versions compare part by part,
 * major first, and a nightly version comes before the release with the same
 * three parts.
 */
export declare class Version {
  /**
   * The major part, the first of the three.
   */
  public readonly major: number;

  /**
   * The minor part, the second of the three.
   */
  public readonly minor: number;

  /**
   * The patch part, the last of the three.
   */
  public readonly patch: number;

  /**
   * A nightly version's date, written `YYYYMMDD`, such as `20261101`; `null`
   * for a release.
   */
  public readonly nightlyDate: string | null;

  /**
   * Creates a version from its three parts and, for a nightly version, its
   * date.
   *
   * @param major The major part: a whole number from 0 to
   * `Number.MAX_SAFE_INTEGER`.
   * @param minor The minor part, in the same range.
   * @param patch The patch part, in the same range.
   * @param nightlyDate A nightly version's date: a calendar date written
   * `YYYYMMDD`, from year 1000, such as `20261101`. Omitted or `null`, the
   * version is a release.
   * @throws VersionException, synchronously, if a part is negative, not a
   * whole number, or greater than `Number.MAX_SAFE_INTEGER`, or if the date
   * is not a calendar date written that way.
   * @example
   * ```ts
   * import { Version } from "@noldova/tools.pipelines";
   *
   * new Version(1, 4, 0).toString(); // "1.4.0"
   * new Version(1, 4, 1, "20261101").toString(); // "1.4.1-nightly.20261101"
   * // new Version(1, -1, 0) and new Version(1, 4, 1, "20261131") throw VersionException.
   * ```
   */
  public constructor(major: number, minor: number, patch: number, nightlyDate?: string | null);

  /**
   * Reads a version from its text.
   *
   * @param text The version's text: exactly three whole numbers joined by
   * dots, each without a sign or a leading zero, such as `1.4.0`, optionally
   * followed by `-nightly.` and a calendar date written `YYYYMMDD`, such as
   * `1.4.1-nightly.20261101`, with nothing before or after them.
   * @returns A new version with the text's parts and, for a nightly version,
   * its date.
   * @throws VersionException, synchronously, if the text is not of that form,
   * if a part is greater than `Number.MAX_SAFE_INTEGER`, or if the date is
   * not a calendar date.
   * @example
   * ```ts
   * import { Version } from "@noldova/tools.pipelines";
   *
   * Version.parse("1.4.0").minor; // 4
   * Version.parse("1.4.1-nightly.20261101").nightlyDate; // "20261101"
   * // Version.parse("1.04.0"), Version.parse("v1.4.0") and
   * // Version.parse("1.4.0-beta.1") throw VersionException.
   * ```
   */
  public static parse(text: string): Version;

  /**
   * Tells why a text is not a version, without throwing, for a text that
   * comes from outside the program, such as a command-line value.
   *
   * @param text The text to check, of the form {@link Version.parse} reads.
   * @returns `null` if {@link Version.parse} reads the text, otherwise the
   * message its `VersionException` would carry: that the text is not of the
   * form, that a part is greater than `Number.MAX_SAFE_INTEGER`, or that the
   * date is not a calendar date.
   * @example
   * ```ts
   * import { Version } from "@noldova/tools.pipelines";
   *
   * Version.validate("1.4.0"); // null
   * Version.validate("1.4"); // "\"1.4\" is not a version: a version is major.minor.patch, …"
   * Version.validate("1.4.1-nightly.20261131"); // "A nightly version's date must be a calendar date …"
   * ```
   */
  public static validate(text: string): string | null;

  /**
   * Compares this version with another, major part first, then minor, then
   * patch; with the same three parts, a nightly version comes before the
   * release, and nightly versions come in the order of their dates.
   *
   * @param other The version to compare with.
   * @returns -1 if this version comes before the other, 0 if both are the
   * same version, and 1 if this version comes after it.
   * @example
   * ```ts
   * import { Version } from "@noldova/tools.pipelines";
   *
   * Version.parse("1.4.0").compareTo(Version.parse("1.10.0")); // -1
   * Version.parse("2.0.0").compareTo(Version.parse("1.99.99")); // 1
   * Version.parse("1.4.1-nightly.20261101").compareTo(Version.parse("1.4.1")); // -1
   * Version.parse("1.4.1-nightly.20261102").compareTo(Version.parse("1.4.1-nightly.20261101")); // 1
   * ```
   */
  public compareTo(other: Version): number;

  /**
   * Tells whether another version has the same three parts and the same
   * nightly date, or is a release as this one is.
   *
   * @param other The version to compare with.
   * @returns `true` if both are the same version, otherwise `false`.
   * @example
   * ```ts
   * import { Version } from "@noldova/tools.pipelines";
   *
   * Version.parse("1.4.0").equals(new Version(1, 4, 0)); // true
   * Version.parse("1.4.1").equals(Version.parse("1.4.1-nightly.20261101")); // false
   * ```
   */
  public equals(other: Version): boolean;

  /**
   * Gives the first release of the next minor version, the upper bound of a
   * sibling package's peer range.
   *
   * @returns The version with the minor part one higher, the patch part 0
   * and no nightly date.
   * @example
   * ```ts
   * import { Version } from "@noldova/tools.pipelines";
   *
   * Version.parse("0.0.9").nextMinor().toString(); // "0.1.0"
   * Version.parse("1.4.1-nightly.20261101").nextMinor().toString(); // "1.5.0"
   * ```
   */
  public nextMinor(): Version;

  /**
   * Writes the version as its text.
   *
   * @returns The three parts joined by dots, such as `1.4.0`, followed for a
   * nightly version by `-nightly.` and its date, such as
   * `1.4.1-nightly.20261101`; reading it with {@link Version.parse} gives an
   * equal version.
   * @example
   * ```ts
   * import { Version } from "@noldova/tools.pipelines";
   *
   * new Version(1, 4, 0).toString(); // "1.4.0"
   * `${new Version(0, 0, 4, "20261101")}`; // "0.0.4-nightly.20261101"
   * ```
   */
  public toString(): string;
}

/**
 * What a program wrote and how it ended.
 */
export declare class ProcessResult {
  /**
   * The program's exit code, `0` when it succeeded; `null` when it ended
   * through a signal instead.
   */
  public readonly exitCode: number | null;

  /**
   * Everything the program wrote to its standard output, as UTF-8 text.
   */
  public readonly output: string;

  /**
   * Everything the program wrote to its error output, as UTF-8 text.
   */
  public readonly errorOutput: string;

  /**
   * Creates the result of a program's run.
   *
   * @param exitCode The exit code, or `null` when the program ended through
   * a signal.
   * @param output What the program wrote to its standard output.
   * @param errorOutput What the program wrote to its error output.
   * @example
   * ```ts
   * import { ProcessResult } from "@noldova/tools.pipelines";
   *
   * const result = new ProcessResult(0, "git version 2.55.0\n", "");
   * result.isSuccessful; // true
   * ```
   */
  public constructor(exitCode: number | null, output: string, errorOutput: string);

  /**
   * Whether the program succeeded, its exit code `0`.
   *
   * @example
   * ```ts
   * import { ProcessResult } from "@noldova/tools.pipelines";
   *
   * new ProcessResult(1, "", "").isSuccessful; // false
   * new ProcessResult(null, "", "").isSuccessful; // false, the program ended through a signal
   * ```
   */
  public get isSuccessful(): boolean;
}

/**
 * What a step found: that it succeeded, or that it failed, each with the
 * message a pipeline's log shows. A failed check is a result, not an
 * exception; a result never changes after it is created.
 */
export declare class StepResult {
  /**
   * Whether the step succeeded.
   */
  public readonly isSuccessful: boolean;

  /**
   * The message for the log: what the step did, or what is wrong.
   */
  public readonly message: string;

  private constructor();

  /**
   * Creates the result of a step that succeeded.
   *
   * @param message What the step did, such as what it checked.
   * @returns A result whose `isSuccessful` is `true`.
   * @example
   * ```ts
   * import { StepResult } from "@noldova/tools.pipelines";
   *
   * StepResult.succeeded("The archives hold 0.0.4.").isSuccessful; // true
   * ```
   */
  public static succeeded(message: string): StepResult;

  /**
   * Creates the result of a step that failed.
   *
   * @param message What is wrong, written so the reader can fix it.
   * @returns A result whose `isSuccessful` is `false`.
   * @example
   * ```ts
   * import { StepResult } from "@noldova/tools.pipelines";
   *
   * StepResult.failed("Commit 225059f… is not on origin/main.").isSuccessful; // false
   * ```
   */
  public static failed(message: string): StepResult;
}

/**
 * A file a checkout tracks, as {@link Git.listTrackedFilesAsync} lists it.
 */
export declare class TrackedFile {
  /**
   * The file's path from the working directory, with `/` between folders.
   */
  public readonly filePath: string;

  /**
   * The line endings of the file's committed content, as git names them:
   * `"lf"`, `"crlf"`, `"mixed"`, `"none"` for text without a line ending,
   * `"-text"` for content git sees as binary, or `""` for an entry without
   * content of its own, such as a submodule.
   */
  public readonly lineEndings: string;

  /**
   * Whether the file is text: not a symbolic link, not an entry without
   * content of its own, not binary as git sees its content, and not marked
   * `-text`, or `binary`, in `.gitattributes`.
   */
  public readonly isText: boolean;

  /**
   * Creates a tracked file.
   *
   * @param filePath The file's path from the working directory.
   * @param lineEndings The line endings of its committed content.
   * @param isText Whether the file is text.
   * @example
   * ```ts
   * import { TrackedFile } from "@noldova/tools.pipelines";
   *
   * new TrackedFile("README.md", "lf", true).isText; // true
   * ```
   */
  public constructor(filePath: string, lineEndings: string, isText: boolean);
}

/**
 * A package and the path of its archive, as {@link ArchiveStep} checked it.
 */
export declare class PackageArchive {
  /**
   * The package's name, such as `@noldova/tools.pipelines`.
   */
  public readonly packageName: string;

  /**
   * The archive's path, such as
   * `archives/noldova-tools.pipelines-0.0.4.tgz`.
   */
  public readonly filePath: string;

  /**
   * Creates the pair.
   *
   * @param packageName The package's name.
   * @param filePath The archive's path.
   * @example
   * ```ts
   * import { PackageArchive } from "@noldova/tools.pipelines";
   *
   * const archive = new PackageArchive("@noldova/tools.pipelines", "archives/noldova-tools.pipelines-0.0.4.tgz");
   * ```
   */
  public constructor(packageName: string, filePath: string);
}

/**
 * What {@link ArchiveStep.checkAsync} found: its result, and the archives it
 * checked when it succeeded.
 */
export declare class ArchiveCheck {
  /**
   * The archive step's result.
   */
  public readonly result: StepResult;

  /**
   * Each expected package with its archive, in the order to publish them: each time, the first package by name whose
   * dependencies, through `dependencies` or `peerDependencies`, are published, when the result succeeded; none when it failed.
   */
  public readonly archives: readonly PackageArchive[];

  /**
   * Creates the check.
   *
   * @param result The archive step's result.
   * @param archives The archives it checked.
   * @example
   * ```ts
   * import { ArchiveCheck, StepResult } from "@noldova/tools.pipelines";
   *
   * const check = new ArchiveCheck(StepResult.failed("There is no folder archives."), []);
   * ```
   */
  public constructor(result: StepResult, archives: readonly PackageArchive[]);
}

/**
 * One package a repository builds, as its `build.json` names it: its folder
 * under `src/`, and the scripts that run before, instead of and after the
 * TypeScript compile.
 */
export declare class BuildPackage {
  /**
   * The package's folder name, such as `noldova.tools.pipelines`.
   */
  public readonly name: string;

  /**
   * The package's folder under `src/`, such as
   * `parsers/noldova.example.parsers`; its last segment is the name.
   */
  public readonly path: string;

  /**
   * The package's npm name, the scope, `/` and the folder name after
   * `noldova.`, such as `@noldova/tools.pipelines`.
   */
  public readonly packageName: string;

  /**
   * The script that runs before the compile, a path in the checkout, or
   * `null`.
   */
  public readonly pre: string | null;

  /**
   * The script that runs instead of the TypeScript compile, a path in the
   * checkout, or `null` for the compile of `src/<path>/src/tsconfig.json`.
   */
  public readonly compile: string | null;

  /**
   * The script that runs after the compile, a path in the checkout, or
   * `null`.
   */
  public readonly post: string | null;

  /**
   * Creates the package.
   *
   * @param name The folder name, such as `noldova.tools.pipelines`.
   * @param path The folder under `src/`. Omitted, it is the name.
   * @param pre The script before the compile. Omitted, there is none.
   * @param compile The script instead of the compile. Omitted, the package
   * compiles with TypeScript.
   * @param post The script after the compile. Omitted, there is none.
   * @param scope The npm scope the package publishes under. Omitted, it is
   * `@noldova`.
   * @example
   * ```ts
   * import { BuildPackage } from "@noldova/tools.pipelines";
   *
   * const buildPackage = new BuildPackage("noldova.tools.pipelines");
   * buildPackage.packageName; // "@noldova/tools.pipelines"
   * buildPackage.buildFolder; // "_build/packages/noldova.tools.pipelines"
   * ```
   */
  public constructor(name: string, path?: string, pre?: string | null, compile?: string | null, post?: string | null, scope?: string);

  /**
   * The package's source folder in the checkout, `src/<path>`.
   */
  public get sourceFolder(): string;

  /**
   * The folder the package is built into, `_build/packages/<name>`.
   */
  public get buildFolder(): string;

  /**
   * The folder the package's tests compile into, `_build/tests/<name>`.
   */
  public get testsFolder(): string;

  /**
   * Names the archive `npm pack` makes of a version of the package.
   *
   * @param version The version, such as `0.0.5`.
   * @returns The file name, such as `noldova-tools.pipelines-0.0.5.tgz`.
   * @example
   * ```ts
   * import { BuildPackage } from "@noldova/tools.pipelines";
   *
   * new BuildPackage("noldova.tools.pipelines").archiveName("0.0.5"); // "noldova-tools.pipelines-0.0.5.tgz"
   * ```
   */
  public archiveName(version: string): string;
}

/**
 * The packages a repository builds, in the order it builds them, as its
 * `build.json` names them:
 * `{ "scope": "<npm scope>", "packages": [{ "name": "<folder>", "path": "<folder under src/>", "pre": "<script>", "compile": "<script>", "post": "<script>" }] }`,
 * where only the packages and their names are required, and the scope,
 * such as `@noldova`, the default, names every package. A package's folder name is `noldova.` and
 * lowercase segments joined by dots, its path is a relative folder whose
 * last segment is the name, and each script is a relative path inside the
 * checkout that Node.js runs with the package's source folder and build
 * folder as its values.
 */
export declare class BuildConfig {
  /**
   * The npm scope the packages publish under, such as `@noldova`.
   */
  public readonly scope: string;

  /**
   * The packages, in the order `build.json` names them.
   */
  public readonly packages: readonly BuildPackage[];

  /**
   * The suite's hang limit in milliseconds, `build.json`'s
   * `testTimeoutMilliseconds`, which {@link TestStep} and
   * {@link TimingStep} require; undefined when the file sets none.
   */
  public readonly testTimeoutMilliseconds: number | undefined;

  /**
   * Creates the configuration.
   *
   * @param scope The npm scope the packages publish under.
   * @param packages The packages, in build order.
   * @param testTimeoutMilliseconds The suite's hang limit in milliseconds, left out for none.
   * @example
   * ```ts
   * import { BuildConfig, BuildPackage } from "@noldova/tools.pipelines";
   *
   * const config = new BuildConfig("@noldova", [new BuildPackage("noldova.tools.pipelines")]);
   * ```
   */
  public constructor(scope: string, packages: readonly BuildPackage[], testTimeoutMilliseconds?: number);

  /**
   * The packages' npm names, such as `@noldova/tools.pipelines`.
   */
  public get packageNames(): readonly string[];

  /**
   * Reads a checkout's `build.json`.
   *
   * @param directory The checkout's root.
   * @returns The configuration.
   * @throws {@link BuildException} when the file is missing or names a scope
   * that is not an npm scope, no package, a package twice, a name that is not a package folder name, a
   * path or a script outside the checkout, or a `testTimeoutMilliseconds` that is not positive; `JsonException` from
   * `@noldova/context.json` when it is not JSON, lacks a field, or has a `testTimeoutMilliseconds` that is not an integer.
   * @example
   * ```ts
   * import { BuildConfig } from "@noldova/tools.pipelines";
   *
   * BuildConfig.read(process.cwd()).packageNames; // ["@noldova/tools.pipelines", "@noldova/tools.pipelines.github"]
   * ```
   */
  public static read(directory: string): BuildConfig;

  /**
   * Reads the text of a `build.json`.
   *
   * @param text The file's text.
   * @returns The configuration.
   * @throws {@link BuildException} when the text names a scope that is not
   * an npm scope, no package, a package twice, a name that is not a package folder name, a path or a
   * script outside the checkout, or a `testTimeoutMilliseconds` that is not positive; `JsonException` from
   * `@noldova/context.json` when it is not JSON, lacks a field, or has a `testTimeoutMilliseconds` that is not an integer.
   * @example
   * ```ts
   * import { BuildConfig } from "@noldova/tools.pipelines";
   *
   * BuildConfig.parse("{\"packages\":[{\"name\":\"noldova.example\"}]}").packages[0]?.packageName; // "@noldova/example"
   * ```
   */
  public static parse(text: string): BuildConfig;
}

/**
 * A step of a pipeline that a {@link CommandLine} runs by its name, such as
 * {@link SourceStep}.
 */
export declare interface IStep {
  /**
   * The name a command line gives to run the step, such as `"source"`.
   */
  readonly name: string;

  /**
   * The values the step takes, as a usage line shows them, such as
   * `"<version> <commit>"`; `""` for a step that takes none.
   */
  readonly usage: string;

  /**
   * Runs the step.
   *
   * @param values The values given after the step's name, in order. The step
   * checks them itself, so a wrong number or form fails the step instead of
   * throwing.
   * @returns A promise of what the step found. It never rejects for a failed
   * check, only when something else goes wrong, such as with a
   * {@link PipelineException}.
   * @example
   * ```ts
   * import { type IStep, StepResult } from "@noldova/tools.pipelines";
   *
   * const step: IStep = {
   *   name: "greet",
   *   usage: "<name>",
   *   runAsync: async values => StepResult.succeeded(`Hello, ${values.join(" ")}.`)
   * };
   * (await step.runAsync(["world"])).message; // "Hello, world."
   * ```
   */
  runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * Where a {@link CommandLine} writes a step's message; each pipeline host
 * implements it, such as by writing a failure as the host's error annotation.
 */
export declare interface IStepOutput {
  /**
   * Writes a line of a step's progress while it runs, such as the package it
   * builds or a line of a coverage report.
   *
   * @param message The line.
   * @example
   * ```ts
   * import type { IStepOutput } from "@noldova/tools.pipelines";
   *
   * const output: IStepOutput = {
   *   writeProgress: message => console.log(message),
   *   writeProgressStart: message => process.stdout.write(message),
   *   writeSuccess: message => console.log(message),
   *   writeFailure: message => console.error(message)
   * };
   * output.writeProgress("Building @noldova/tools.pipelines...");
   * ```
   */
  writeProgress(message: string): void;

  /**
   * Writes the start of a progress line without ending it, such as the
   * package a step builds; the next `writeProgress` ends the line, such as
   * with ` Done.`.
   *
   * @param message The line's start.
   * @example
   * ```ts
   * import type { IStepOutput } from "@noldova/tools.pipelines";
   *
   * const output: IStepOutput = {
   *   writeProgress: message => console.log(message),
   *   writeProgressStart: message => process.stdout.write(message),
   *   writeSuccess: message => console.log(message),
   *   writeFailure: message => console.error(message)
   * };
   * output.writeProgressStart("Building @noldova/tools.pipelines...");
   * output.writeProgress(" Done.");
   * ```
   */
  writeProgressStart(message: string): void;

  /**
   * Writes the message of a step that succeeded.
   *
   * @param message The step's message.
   * @example
   * ```ts
   * import type { IStepOutput } from "@noldova/tools.pipelines";
   *
   * const output: IStepOutput = {
   *   writeProgress: message => console.log(message),
   *   writeProgressStart: message => process.stdout.write(message),
   *   writeSuccess: message => console.log(message),
   *   writeFailure: message => console.error(message)
   * };
   * output.writeSuccess("Commit 225059f… is on origin/main, and its version.json holds 0.0.4.");
   * ```
   */
  writeSuccess(message: string): void;

  /**
   * Writes the message of a step that failed, or the usage line when the
   * command line names no step it has. An empty message, from a step that
   * wrote why it failed as progress, writes nothing.
   *
   * @param message What is wrong.
   * @example
   * ```ts
   * import type { IStepOutput } from "@noldova/tools.pipelines";
   *
   * const output: IStepOutput = {
   *   writeProgress: message => console.log(message),
   *   writeProgressStart: message => process.stdout.write(message),
   *   writeSuccess: message => console.log(message),
   *   writeFailure: message => console.error(message)
   * };
   * output.writeFailure("Commit 225059f… is not on origin/main.");
   * ```
   */
  writeFailure(message: string): void;
}

/**
 * How the {@link TagStep} reads and creates a tag on the pipeline's host,
 * which implements it, such as through the host's API.
 */
export declare interface ITagHost {
  /**
   * Reads the commit a tag points to, following an annotated tag to its
   * commit.
   *
   * @param tag The tag's name, such as `v0.0.4`.
   * @returns A promise of the commit's full id, `""` when the host has no
   * such tag, or a failed {@link StepResult} that says why the host could not
   * answer.
   * @example
   * ```ts
   * import type { ITagHost } from "@noldova/tools.pipelines";
   *
   * const tags = new Map<string, string>();
   * const host: ITagHost = {
   *   readTagAsync: async tag => tags.get(tag) ?? "",
   *   createTagAsync: async (tag, commit) => tags.has(tag) ? false : (tags.set(tag, commit), true)
   * };
   * await host.readTagAsync("v0.0.4"); // ""
   * ```
   */
  readTagAsync(tag: string): Promise<string | StepResult>;

  /**
   * Creates a tag at a commit, unless the host already has a tag of that
   * name; it never moves a tag.
   *
   * @param tag The tag's name, such as `v0.0.4`.
   * @param commit The commit's full id.
   * @returns A promise of `true` when it created the tag, `false` when the
   * host already has a tag of that name, such as one another run made, or a
   * failed {@link StepResult} that says why the host could not create it.
   * @example
   * ```ts
   * import type { ITagHost } from "@noldova/tools.pipelines";
   *
   * const tags = new Map<string, string>();
   * const host: ITagHost = {
   *   readTagAsync: async tag => tags.get(tag) ?? "",
   *   createTagAsync: async (tag, commit) => tags.has(tag) ? false : (tags.set(tag, commit), true)
   * };
   * await host.createTagAsync("v0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"); // true
   * await host.createTagAsync("v0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"); // false
   * ```
   */
  createTagAsync(tag: string, commit: string): Promise<boolean | StepResult>;
}

/**
 * How the {@link DependentsStep} reaches the repositories that may pin a
 * release's packages, on the pipeline's host, which implements it, such as
 * through the host's API and git.
 */
export declare interface IUpdateHost {
  /**
   * The environment variables that hold the host's credentials, such as
   * `GITHUB_TOKEN`; the step keeps them from npm when it refreshes a
   * repository's lock files.
   */
  readonly credentialVariables: readonly string[];

  /**
   * Reads the name of the repository that released, which names the branch
   * of each update.
   *
   * @returns The name, such as `tools`, or a failed
   * {@link StepResult} that says what the host lacks to name it.
   */
  readSourceName(): string | StepResult;

  /**
   * Lists the repositories the host may update, leaving out the one that
   * released.
   *
   * @returns A promise of the repositories' full names, such as
   * `noldova-com/example`, or a failed {@link StepResult} that says why
   * the host could not answer.
   */
  listRepositoriesAsync(): Promise<readonly string[] | StepResult>;

  /**
   * Reads the release notes of a version, from the change that merged its
   * commit.
   *
   * @param version The version, such as `0.0.4`.
   * @param commit The commit the version was released from.
   * @returns A promise of the notes' section, starting with its heading, `""`
   * when no change merged the commit or the one that did has none, or a failed {@link StepResult} that says why
   * the host could not answer.
   */
  readReleaseNotesAsync(version: string, commit: string): Promise<string | StepResult>;

  /**
   * Starts a repository's own relock, when the host can: the relock runs the
   * {@link RelockStep} in a checkout of the commit, prepared as the
   * repository's own build does, while the step goes on to the next
   * repository.
   *
   * @param repository The repository's full name.
   * @param commit The commit the relock checks out.
   * @param request The release, which the relock step reads.
   * @returns A promise of what names the started relock, for
   * {@link readRelockAsync}, `null` when the repository doesn't relock itself
   * and the step relocks it in its own checkout, or a failed
   * {@link StepResult} that says why the host could not start it.
   */
  startRelockAsync(repository: string, commit: string, request: string): Promise<string | null | StepResult>;

  /**
   * Waits for a relock {@link startRelockAsync} started and reads what its
   * relock step wrote. The host's waits for all the relocks of one step
   * share one time limit, since every relock starts before the first is
   * read.
   *
   * @param repository The repository's full name.
   * @param run What {@link startRelockAsync} answered.
   * @returns A promise of the relock step's result file, which
   * {@link RelockedFiles.parse} reads, or a failed {@link StepResult} that
   * says why the host could not read it, such as a relock that failed or
   * didn't finish within the time limit.
   */
  readRelockAsync(repository: string, run: string): Promise<string | StepResult>;

  /**
   * Checks out a repository's default branch into a new directory, as a git
   * clone the step can commit in.
   *
   * @param repository The repository's full name.
   * @param directory The directory, which doesn't exist yet.
   * @returns A promise of `null` once it is checked out, or a failed
   * {@link StepResult} that says why not.
   */
  checkOutAsync(repository: string, directory: string): Promise<StepResult | null>;

  /**
   * Fetches the commit a branch of the repository is at into the clone, so
   * the step can read who made it.
   *
   * @param repository The repository's full name.
   * @param directory The clone's directory.
   * @param branch The branch, such as `pipelines/update-tools`.
   * @returns A promise of the commit's full id, `null` when the repository
   * has no such branch, or a failed {@link StepResult} that says why not.
   */
  fetchBranchAsync(repository: string, directory: string, branch: string): Promise<string | null | StepResult>;

  /**
   * Pushes the clone's checked-out commit to a branch of the repository.
   *
   * @param repository The repository's full name.
   * @param directory The clone's directory.
   * @param branch The branch, such as `pipelines/update-tools`.
   * @param replaced `null` to create the branch, which fails if it exists,
   * or the commit {@link fetchBranchAsync} found it at, to replace it only
   * while it is still at that commit.
   * @returns A promise of `null` once it is pushed, or a failed
   * {@link StepResult} that says why not.
   */
  pushAsync(repository: string, directory: string, branch: string, replaced: string | null): Promise<StepResult | null>;

  /**
   * Proposes a pushed branch for merging into the default branch: opens the
   * change and what links it, or, when one is open for the branch already,
   * replaces its title and description.
   *
   * @param repository The repository's full name.
   * @param branch The pushed branch.
   * @param title The change's title.
   * @param body The change's description, in Markdown.
   * @param summary One sentence that says why the change is proposed, for
   * what links it, such as `A release moved packages this repository pins
   * exactly`.
   * @returns A promise of the change's address, or a failed
   * {@link StepResult} that says why not.
   */
  proposeAsync(repository: string, branch: string, title: string, body: string, summary: string): Promise<string | StepResult>;
}

/**
 * How the {@link PruneStep} lists and deletes a package's versions on a
 * registry, and reads the lock files that may still install them, which the
 * registry's host implements, such as through the host's API.
 */
export declare interface IRegistryHost {
  /**
   * The registry the host lists and deletes versions on, an `https` URL such
   * as `https://npm.pkg.github.com/`; the prune step runs only for it, and
   * never for npm's registry, `https://registry.npmjs.org/`.
   */
  readonly registry: string;

  /**
   * Lists every version of a package the registry has.
   *
   * @param packageName The package's name, inside its scope, such as
   * `@noldova/tools.pipelines`.
   * @returns A promise of the versions' texts, in any order, including any
   * that are not release versions, or a failed {@link StepResult} that says
   * why the host could not list them.
   * @example
   * ```ts
   * import type { IRegistryHost } from "@noldova/tools.pipelines";
   *
   * const versions = new Map([["@noldova/a", ["0.0.3", "0.0.4"]]]);
   * const host: IRegistryHost = {
   *   registry: "https://npm.pkg.github.com/",
   *   readVersionsAsync: async packageName => versions.get(packageName) ?? [],
   *   deleteVersionAsync: async () => true,
   *   readLockFilesAsync: async () => new Map()
   * };
   * await host.readVersionsAsync("@noldova/a"); // ["0.0.3", "0.0.4"]
   * ```
   */
  readVersionsAsync(packageName: string): Promise<readonly string[] | StepResult>;

  /**
   * Deletes one version of a package from the registry.
   *
   * @param packageName The package's name, inside its scope.
   * @param version The version's text, as {@link IRegistryHost.readVersionsAsync}
   * listed it.
   * @returns A promise of `true` when it deleted the version, `false` when
   * the registry no longer has it, such as after another run deleted it, or
   * a failed {@link StepResult} that says why the host could not delete it.
   * @example
   * ```ts
   * import type { IRegistryHost } from "@noldova/tools.pipelines";
   *
   * const versions = new Set(["0.0.3", "0.0.4"]);
   * const host: IRegistryHost = {
   *   registry: "https://npm.pkg.github.com/",
   *   readVersionsAsync: async () => [...versions],
   *   deleteVersionAsync: async (packageName, version) => versions.delete(version),
   *   readLockFilesAsync: async () => new Map()
   * };
   * await host.deleteVersionAsync("@noldova/a", "0.0.3"); // true
   * await host.deleteVersionAsync("@noldova/a", "0.0.3"); // false
   * ```
   */
  deleteVersionAsync(packageName: string, version: string): Promise<boolean | StepResult>;

  /**
   * Reads the npm lock files of every repository that may install the
   * packages, so the prune step keeps each version one of them locks.
   *
   * @returns A promise of each lock file's text by a name that says where it
   * is, such as `noldova-com/tools/package-lock.json`, or a failed
   * {@link StepResult} that says why the host could not read them all.
   * @example
   * ```ts
   * import type { IRegistryHost } from "@noldova/tools.pipelines";
   *
   * const host: IRegistryHost = {
   *   registry: "https://npm.pkg.github.com/",
   *   readVersionsAsync: async () => [],
   *   deleteVersionAsync: async () => true,
   *   readLockFilesAsync: async () => new Map([["app/package-lock.json", "{ \"packages\": {} }"]])
   * };
   * await host.readLockFilesAsync(); // Map { "app/package-lock.json" => "{ \"packages\": {} }" }
   * ```
   */
  readLockFilesAsync(): Promise<ReadonlyMap<string, string> | StepResult>;
}

/**
 * The command-line base a pipeline host builds its command line on: it runs
 * the step its first value names with the values after it, writes the step's
 * message, and gives the exit code.
 */
export declare class CommandLine {
  /**
   * Creates a command line over its steps.
   *
   * @param programName The name the usage line shows, such as the command a
   * workflow calls.
   * @param steps The steps it can run, each with its own name; the usage
   * line lists them in this order.
   * @param output Where it writes each message.
   * @example
   * ```ts
   * import { CommandLine, Git, ProcessRunner, SourceStep } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * const commandLine = new CommandLine("pipelines", [new SourceStep(git)], {
   *   writeProgress: message => console.log(message),
   *   writeProgressStart: message => process.stdout.write(message),
   *   writeSuccess: message => console.log(message),
   *   writeFailure: message => console.error(message)
   * });
   * ```
   */
  public constructor(programName: string, steps: readonly IStep[], output: IStepOutput);

  /**
   * Runs the step the first value names.
   *
   * @param values The command line's values after the program, such as
   * `["source", "0.0.4", "<commit>"]`.
   * @returns A promise of the exit code: `0` after a step that succeeded,
   * whose message it wrote with {@link IStepOutput.writeSuccess}; `1` after a
   * step that failed, whose message it wrote with
   * {@link IStepOutput.writeFailure}, or when no step has the first value's
   * name, after writing the usage line, such as
   * `Usage: pipelines source <version> <commit>`. It rejects with what the
   * step rejects with, such as a {@link PipelineException}.
   * @example
   * ```ts
   * import { CommandLine, Git, ProcessRunner, SourceStep } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * const commandLine = new CommandLine("pipelines", [new SourceStep(git)], {
   *   writeProgress: message => console.log(message),
   *   writeProgressStart: message => process.stdout.write(message),
   *   writeSuccess: message => console.log(message),
   *   writeFailure: message => console.error(message)
   * });
   * process.exitCode = await commandLine.runAsync(process.argv.slice(2));
   * ```
   */
  public runAsync(values: readonly string[]): Promise<number>;
}

/**
 * Runs a program without a shell and collects what it writes.
 */
export declare class ProcessRunner {
  /**
   * Runs a program to its end.
   *
   * @param program The program, found on the `PATH` as the operating system
   * finds it, or a path to it.
   * @param values The values passed to the program, each as one argument,
   * never read by a shell.
   * @param workingDirectory The directory the program runs in.
   * @param environment Variables the program gets on top of this process's
   * own, such as a credential only it may read, where a variable set to
   * `undefined` is kept from it; omitted, it gets this process's variables
   * alone.
   * @param timeoutMilliseconds How long the program may run; a program that
   * runs longer is killed and resolves with no exit code, what it wrote, and
   * a last line in its error output that says it was stopped. Only the
   * program itself is killed, not what it starts, so the limit holds on Linux
   * and macOS, where npm runs directly, and not for a program run through
   * `cmd.exe` on Windows. Omitted, it may run for as long as it takes.
   * @returns A promise of the program's exit code and of what it wrote. A
   * program that fails still resolves, with its exit code; the promise
   * rejects with {@link ProcessException} only when the program cannot
   * start, such as when it is not installed or the directory does not exist.
   * @example
   * ```ts
   * import { ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const result = await new ProcessRunner().runAsync("git", ["--version"], process.cwd());
   * result.isSuccessful; // true where git is installed
   * ```
   */
  public runAsync(program: string, values: readonly string[], workingDirectory: string, environment?: Readonly<Record<string, string | undefined>>, timeoutMilliseconds?: number): Promise<ProcessResult>;

  /**
   * Runs a program to its end with this process's input and output, so what
   * it writes shows as it runs, such as a test run's progress.
   *
   * @param program The program, found on the `PATH` or a path to it.
   * @param values The values passed to the program, each as one argument,
   * never read by a shell.
   * @param workingDirectory The directory the program runs in.
   * @param environment Variables the program gets on top of this process's
   * own.
   * @returns A promise of the program's exit code, or `null` when a signal
   * ended it. It rejects with {@link ProcessException} only when the program
   * cannot start.
   * @example
   * ```ts
   * import { ProcessRunner } from "@noldova/tools.pipelines";
   *
   * await new ProcessRunner().runVisibleAsync("git", ["--version"], process.cwd(), {}); // 0, after git printed its version
   * ```
   */
  public runVisibleAsync(program: string, values: readonly string[], workingDirectory: string, environment: Readonly<Record<string, string>>): Promise<number | null>;
}

/**
 * Reads what a step needs from a clone of a git repository, through the
 * `git` program.
 */
export declare class Git {
  /**
   * The directory git runs in, as the constructor was given it.
   */
  public readonly workingDirectory: string;

  /**
   * Creates a reader of one clone.
   *
   * @param processRunner What runs `git`.
   * @param workingDirectory The clone's directory, or any directory inside
   * it.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * ```
   */
  public constructor(processRunner: ProcessRunner, workingDirectory: string);

  /**
   * Adds a worktree of the clone at a commit, detached from any branch.
   *
   * @param directory The worktree's directory: a new or empty one.
   * @param commit The commit, which the clone holds.
   * @returns A promise that resolves once the worktree is checked out. It
   * rejects with {@link ProcessException} if git cannot start or fails, such
   * as when the directory holds files.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * await git.addWorktreeAsync("/tmp/second-build", await git.readHeadAsync());
   * ```
   */
  public addWorktreeAsync(directory: string, commit: string): Promise<void>;

  /**
   * Commits every change to a tracked file, without running the clone's
   * hooks, as the author and committer git's settings or environment name.
   *
   * @param message The commit's message.
   * @returns A promise that resolves once the commit is made. It rejects with
   * {@link ProcessException} if git cannot start or fails, such as when
   * nothing changed.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * await new Git(new ProcessRunner(), "/tmp/example").commitAllAsync("Move the pins of tools's packages to 0.0.4");
   * ```
   */
  public commitAllAsync(message: string): Promise<void>;

  /**
   * Removes a worktree and its directory, with the files a build wrote in
   * it.
   *
   * @param directory The worktree's directory.
   * @returns A promise that resolves once the worktree is removed. It rejects
   * with {@link ProcessException} if git cannot start or fails, such as when
   * the directory is not a worktree of the clone.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * await new Git(new ProcessRunner(), process.cwd()).removeWorktreeAsync("/tmp/second-build");
   * ```
   */
  public removeWorktreeAsync(directory: string): Promise<void>;

  /**
   * Tells whether a revision names a commit in the clone.
   *
   * @param revision A commit id, or a reference such as
   * `refs/remotes/origin/main`.
   * @returns A promise of `true` if the revision names a commit, otherwise
   * `false`. It rejects with {@link ProcessException} if git cannot start or
   * fails otherwise, such as outside a clone.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * await git.hasCommitAsync("refs/remotes/origin/main"); // true in a clone that fetched main
   * ```
   */
  public hasCommitAsync(revision: string): Promise<boolean>;

  /**
   * Tells whether a commit holds a file.
   *
   * @param commit The commit, which the clone holds.
   * @param filePath The file's path from the repository's root, with `/`
   * between folders, such as `version.json`.
   * @returns A promise of `true` if the commit holds a file at the path,
   * otherwise `false`, also when the path is a folder. It rejects with {@link ProcessException} if git cannot start or
   * fails otherwise.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * await git.hasFileAsync("refs/remotes/origin/main", "version.json"); // true where main holds the file
   * ```
   */
  public hasFileAsync(commit: string, filePath: string): Promise<boolean>;

  /**
   * Tells whether a commit is in another commit's history, such as on a
   * branch.
   *
   * @param commit The commit to look for, which the clone holds.
   * @param descendant The commit or reference whose history is searched; a
   * commit is in its own history.
   * @returns A promise of `true` if the commit is in the descendant's
   * history, otherwise `false`. It rejects with {@link ProcessException} if
   * git cannot start or fails otherwise, such as when the clone holds
   * neither commit.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * await git.isAncestorAsync("HEAD", "refs/remotes/origin/main"); // true when HEAD is on main
   * ```
   */
  public isAncestorAsync(commit: string, descendant: string): Promise<boolean>;

  /**
   * Lists the files a commit holds in a folder and the folders inside it.
   *
   * @param commit The commit, which the clone holds.
   * @param folderPath The folder's path from the repository's root, with `/`
   * between folders, such as `src`.
   * @returns A promise of each file's path from the repository's root, with
   * `/` between folders, in git's order; none when the commit has no such
   * folder. It rejects with {@link ProcessException} if git cannot start or
   * fails otherwise, such as when the clone does not hold the commit.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * await git.listFilesAsync("refs/remotes/origin/main", "src"); // ["src/noldova.tools.pipelines/package.json", …]
   * ```
   */
  public listFilesAsync(commit: string, folderPath: string): Promise<readonly string[]>;

  /**
   * Lists what `git status --porcelain` lists: the checkout's changed,
   * staged and untracked paths, outside the ignored ones.
   *
   * @returns A promise of each line git writes, such as ` M README.md` or
   * `?? notes.txt`, with paths from the repository's root as git quotes
   * them; none for a checkout as committed. It rejects with
   * {@link ProcessException} if git cannot start or fails otherwise, such as
   * outside a clone.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * await git.listChangesAsync(); // [] in a checkout as committed
   * ```
   */
  public listChangesAsync(): Promise<readonly string[]>;

  /**
   * Lists one-based line numbers added or replaced between two commits.
   * Unchanged parts of renamed files, deletions and symbolic links are omitted.
   * @param base The earlier commit.
   * @param head The commit whose paths and line numbers to report.
   * @param patterns Git pathspecs selecting the files to compare.
   * @returns The changed lines keyed by repository-relative path.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   * const git = new Git(new ProcessRunner(), process.cwd());
   * const lines = await git.changedLinesAsync("HEAD^1", "HEAD", ["*.ts"]);
   * ```
   */
  public changedLinesAsync(base: string, head: string, patterns: readonly string[]): Promise<ReadonlyMap<string, ReadonlySet<number>>>;

  /**
   * Lists the files the index tracks in the working directory and the
   * folders inside it.
   *
   * @returns A promise of each file, in git's order, with its line endings
   * and whether it is text; none when the index tracks no file there. It
   * rejects with {@link ProcessException} if git cannot start or fails
   * otherwise, such as outside a clone.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * (await git.listTrackedFilesAsync()).filter(t => t.isText).length; // the number of tracked text files
   * ```
   */
  public listTrackedFilesAsync(): Promise<readonly TrackedFile[]>;

  /**
   * Reads the last bytes of a file as the checkout holds it, which can
   * differ from the committed content when the file was changed after the
   * checkout.
   *
   * @param filePath The file's path from the working directory.
   * @param byteCount How many bytes to read from the file's end.
   * @returns A promise of the file's last `byteCount` bytes, or all of them
   * for a shorter file; `null` when the checkout has no file at the path,
   * such as after the file was deleted. It rejects with the file system's
   * error if the file cannot be read otherwise.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * (await git.readCheckoutFileEndAsync("README.md", 2))?.toString("utf8"); // ".\n"
   * ```
   */
  public readCheckoutFileEndAsync(filePath: string, byteCount: number): Promise<Buffer | null>;

  /**
   * Reads a file as a commit holds it.
   *
   * @param commit The commit, which holds the file.
   * @param filePath The file's path from the repository's root, with `/`
   * between folders.
   * @returns A promise of the file's content as UTF-8 text. It rejects with
   * {@link ProcessException} if git cannot start or cannot read the file,
   * such as when the commit does not hold it.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * await git.readFileAsync("refs/remotes/origin/main", "version.json"); // "{\n  \"version\": \"0.0.4\"\n}\n"
   * ```
   */
  public readFileAsync(commit: string, filePath: string): Promise<string>;

  /**
   * Reads the commit the checkout is at.
   *
   * @returns A promise of the commit's full id. It rejects with
   * {@link ProcessException} if git cannot start or fails otherwise, such as
   * in a clone without commits.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const git = new Git(new ProcessRunner(), process.cwd());
   * await git.readHeadAsync(); // "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"
   * ```
   */
  public readHeadAsync(): Promise<string>;

  /**
   * Reads where the working directory is inside the clone.
   *
   * @returns A promise of the path from the clone's root, ending with `/`,
   * such as `src/`, or empty at the root. It rejects with
   * {@link ProcessException} if git cannot start or fails, such as outside a
   * clone.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * await new Git(new ProcessRunner(), process.cwd()).readPrefixAsync(); // "" at the clone's root
   * ```
   */
  public readPrefixAsync(): Promise<string>;

  /**
   * Reads the email address of a commit's committer.
   *
   * @param revision The commit, such as its id or `HEAD`.
   * @returns A promise of the address. It rejects with
   * {@link ProcessException} if git cannot start or fails, such as for a
   * revision the clone doesn't hold.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * await new Git(new ProcessRunner(), process.cwd()).readCommitterAsync("HEAD"); // "noreply@github.com"
   * ```
   */
  public readCommitterAsync(revision: string): Promise<string>;

  /**
   * Reads a commit's subject, the first line of its message.
   *
   * @param revision The commit, such as its id or `HEAD`.
   * @returns A promise of the subject. It rejects with
   * {@link ProcessException} if git cannot start or fails, such as for a
   * revision the clone doesn't hold.
   * @example
   * ```ts
   * import { Git, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * await new Git(new ProcessRunner(), process.cwd()).readSubjectAsync("HEAD"); // "Move the pins of tools's packages to 0.0.4"
   * ```
   */
  public readSubjectAsync(revision: string): Promise<string>;
}

/**
 * Reads, lists and extracts files in `.tgz` archives through the `tar`
 * program.
 */
export declare class Tar {
  /**
   * Creates the reader.
   *
   * @param processRunner The runner that starts `tar`.
   * @example
   * ```ts
   * import { ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const tar = new Tar(new ProcessRunner());
   * ```
   */
  public constructor(processRunner: ProcessRunner);

  /**
   * Reads one file from an archive.
   *
   * @param archivePath The archive's path, such as
   * `archives/noldova-tools.pipelines-0.0.4.tgz`.
   * @param filePath The file's path inside the archive, such as
   * `package/package.json`.
   * @returns A promise of how `tar` ended: on success, its output is the
   * file's content as UTF-8 text; when the archive is not a `.tgz` or lacks
   * the file, it failed, with `tar`'s message. It rejects with
   * {@link ProcessException} if `tar` cannot start, such as when it is not
   * installed or the archive's folder does not exist.
   * @example
   * ```ts
   * import { ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const result = await new Tar(new ProcessRunner()).readFileAsync("archives/noldova-tools.pipelines-0.0.4.tgz", "package/package.json");
   * result.isSuccessful; // true when the archive holds the file
   * ```
   */
  public readFileAsync(archivePath: string, filePath: string): Promise<ProcessResult>;

  /**
   * Lists the paths an archive holds.
   *
   * @param archivePath The archive's path, such as
   * `archives/noldova-tools.pipelines-0.0.4.tgz`.
   * @returns A promise of how `tar` ended: on success, its output has one
   * path inside the archive on each line, such as `package/package.json`,
   * with a folder's path ending in `/` when the archive lists it; when the
   * archive is not a `.tgz`, it failed, with `tar`'s message. It rejects with
   * {@link ProcessException} if `tar` cannot start, such as when it is not
   * installed or the archive's folder does not exist.
   * @example
   * ```ts
   * import { ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const result = await new Tar(new ProcessRunner()).listFilesAsync("archives/noldova-tools.pipelines-0.0.4.tgz");
   * result.output.split(/\r?\n/).includes("package/LICENSE"); // true when the archive holds its license
   * ```
   */
  public listFilesAsync(archivePath: string): Promise<ProcessResult>;

  /**
   * Extracts every file of an archive into the archive's folder; an npm
   * archive's files land under its `package/` folder.
   *
   * @param archivePath The archive's path, such as
   * `archives/noldova-tools.pipelines-0.0.4.tgz`.
   * @returns A promise of how `tar` ended; when the archive is not a `.tgz`,
   * it failed, with `tar`'s message. It rejects with
   * {@link ProcessException} if `tar` cannot start, such as when it is not
   * installed or the archive's folder does not exist.
   * @example
   * ```ts
   * import { ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const result = await new Tar(new ProcessRunner()).extractAsync("archives/noldova-tools.pipelines-0.0.4.tgz");
   * result.isSuccessful; // true when archives/package holds the archive's files
   * ```
   */
  public extractAsync(archivePath: string): Promise<ProcessResult>;
}

/**
 * Runs the `npm` program's registry commands. It passes no credentials;
 * `npm` takes them from its own configuration, such as the environment a
 * pipeline sets up.
 */
export declare class Npm {
  /**
   * Creates the runner.
   *
   * @param processRunner The runner that starts `npm`.
   * @param workingDirectory The directory `npm` runs in, whose configuration
   * it reads.
   * @param platform The platform npm runs on, as `process.platform` names it;
   * on `win32`, where npm is a command script, it reads npm's version
   * through `cmd.exe`. Omitted, it is `process.platform`.
   * @param environment The variables that name npm's command line, as an npm
   * script sets `npm_execpath`, which packing and installing the built
   * packages run with Node.js. Omitted, it is `process.env`.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const npm = new Npm(new ProcessRunner(), process.cwd());
   * ```
   */
  public constructor(processRunner: ProcessRunner, workingDirectory: string, platform?: string, environment?: Readonly<Record<string, string | undefined>>);

  /**
   * The directory `npm` runs in, as the constructor got it.
   */
  public readonly workingDirectory: string;

  /**
   * Reads a field of a package or a version from the registry, asking the
   * registry rather than `npm`'s cache.
   *
   * @param specifier The package, such as `@noldova/tools.pipelines`, or one
   * of its versions, such as `@noldova/tools.pipelines@0.0.4`.
   * @param field The field, such as `dist.integrity` or `dist-tags.latest`.
   * @param registry The registry's URL.
   * @returns A promise of how `npm view` ended: on success, its output is the
   * field's value, empty when the version or the field doesn't exist. It
   * rejects with {@link ProcessException} if `npm` cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const npm = new Npm(new ProcessRunner(), process.cwd());
   * const result = await npm.viewAsync("@noldova/tools.pipelines", "dist-tags.latest", "https://registry.npmjs.org/");
   * result.output; // "0.0.4\n" once 0.0.4 is the latest version
   * ```
   */
  public viewAsync(specifier: string, field: string, registry: string): Promise<ProcessResult>;

  /**
   * Reads a published version's whole manifest from the registry as JSON
   * with `npm view <specifier> --json --prefer-online`, asking the registry
   * rather than `npm`'s cache; on Windows, through `cmd.exe`.
   *
   * @param specifier The version, such as `@noldova/tools.pipelines@0.0.4`.
   * @param registry The registry's URL, such as the package's
   * `publishConfig.registry`; `null` asks the registry npm's configuration
   * names.
   * @returns A promise of how `npm view` ended: on success, its output is the
   * manifest as JSON, empty when the version doesn't exist. It rejects with
   * {@link ProcessException} if `npm` cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const npm = new Npm(new ProcessRunner(), process.cwd());
   * const result = await npm.viewManifestAsync("@noldova/tools.pipelines@0.0.4", null);
   * JSON.parse(result.output).peerDependencies; // the peers that version was published with
   * ```
   */
  public viewManifestAsync(specifier: string, registry: string | null): Promise<ProcessResult>;

  /**
   * Fetches a published version's archive into npm's cache with
   * `npm cache add <specifier> --prefer-online --loglevel error`, through the
   * registry and credentials npm's configuration names, as an install would,
   * and with npm's error code in its error output even when the environment
   * silences npm, as `npm run --silent` does; on Windows, through `cmd.exe`.
   *
   * @param specifier The version, such as `@noldova/tools.pipelines@0.0.4`.
   * @param registry The registry's URL, such as the package's
   * `publishConfig.registry`; `null` asks the registry npm's configuration
   * names.
   * @returns A promise of how `npm cache add` ended: it fails with `E404` in
   * its output while the registry doesn't serve the version's archive, and
   * with `ETARGET` while the manifest it serves lacks the version. It rejects with {@link ProcessException} if `npm` cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const npm = new Npm(new ProcessRunner(), process.cwd());
   * const result = await npm.fetchArchiveAsync("@noldova/tools.pipelines@0.0.4", null);
   * result.isSuccessful; // true once the registry serves the archive
   * ```
   */
  public fetchArchiveAsync(specifier: string, registry: string | null): Promise<ProcessResult>;

  /**
   * Reads a field of a package or a version from the registry, as
   * {@link Npm.viewAsync} does, and gives its value.
   *
   * @param specifier The package, such as `@noldova/tools.pipelines`, or one
   * of its versions, such as `@noldova/tools.pipelines@0.0.4`.
   * @param field The field, such as `gitHead` or `dist-tags.nightly`.
   * @param registry The registry's URL.
   * @returns A promise of the field's value without surrounding white space,
   * empty when the registry has no such package, version or field, or of a
   * failed {@link StepResult} with one line, such as
   * `@noldova/tools.pipelines: npm view exited with code 1: …`, when `npm`
   * fails otherwise. It rejects with {@link ProcessException} if `npm`
   * cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const npm = new Npm(new ProcessRunner(), process.cwd());
   * const latest = await npm.readFieldOrEmptyAsync("@noldova/tools.pipelines", "dist-tags.latest", "https://registry.npmjs.org/");
   * latest; // "0.0.4" once 0.0.4 is the latest version
   * ```
   */
  public readFieldOrEmptyAsync(specifier: string, field: string, registry: string): Promise<string | StepResult>;

  /**
   * Publishes an archive to the registry under a dist-tag.
   *
   * @param archivePath The archive's path, relative to the current folder or
   * full.
   * @param tag The dist-tag the version gets, such as `latest` or `nightly`.
   * @param access `public` or `restricted`.
   * @param registry The registry's URL.
   * @returns A promise of how `npm publish` ended. It rejects with
   * {@link ProcessException} if `npm` cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const npm = new Npm(new ProcessRunner(), process.cwd());
   * const result = await npm.publishAsync("archives/noldova-tools.pipelines-0.0.4.tgz", "latest", "public", "https://registry.npmjs.org/");
   * result.isSuccessful; // true when the registry took the archive
   * ```
   */
  public publishAsync(archivePath: string, tag: string, access: string, registry: string): Promise<ProcessResult>;

  /**
   * Runs the build script of the package in a directory, with
   * `npm run build`, or on Windows `cmd.exe /d /s /c "npm.cmd run build"`, a
   * fixed command.
   *
   * @param directory The directory whose `package.json` names the build
   * script.
   * @returns A promise of npm's exit code and of what it wrote; a build that
   * fails still resolves. It rejects with {@link ProcessException} if the
   * program cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * (await new Npm(new ProcessRunner(), process.cwd()).buildAsync("/tmp/second-build")).isSuccessful; // true when the build passes
   * ```
   */
  public buildAsync(directory: string): Promise<ProcessResult>;

  /**
   * Asks the build script of the package in the working directory which
   * files it copies into the packages, with
   * `npm run build --silent -- --list-copies`, or on Windows the same through
   * `cmd.exe /d /s /c`, a fixed command. The script prints one line for each
   * copy: the source's path from the repository's root, the package's name
   * and the copy's path inside the package, separated by tabs, with `/`
   * between a path's parts, then the line `end of copies`, its last, also
   * when it copies nothing; it builds nothing.
   *
   * @returns A promise of npm's exit code and of what it wrote. It rejects
   * with {@link ProcessException} if the program cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * (await new Npm(new ProcessRunner(), process.cwd()).listCopiesAsync()).output; // "LICENSE\t@noldova/context.text\tLICENSE\nend of copies\n"
   * ```
   */
  public listCopiesAsync(): Promise<ProcessResult>;

  /**
   * Refreshes a directory's `package-lock.json` from its `package.json`
   * files, with `npm install --package-lock-only --ignore-scripts --no-audit
   * --no-fund`, or on Windows the same through `cmd.exe /d /s /c`, a fixed
   * command; it installs nothing and runs no script. A refresh that runs
   * longer than 5 minutes is stopped, and fails, on Linux and macOS; on
   * Windows, where npm runs through `cmd.exe`, it has no limit.
   *
   * @param directory The directory that holds the `package-lock.json`.
   * @param hiddenVariables The environment variables npm doesn't get, such
   * as a credential meant for something else; omitted, it gets them all.
   * @returns A promise of npm's exit code and of what it wrote; a refresh
   * that fails still resolves. It rejects with {@link ProcessException} if
   * the program cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * (await new Npm(new ProcessRunner(), process.cwd()).lockAsync("/tmp/example")).isSuccessful; // true when the lock file is refreshed
   * ```
   */
  public lockAsync(directory: string, hiddenVariables?: readonly string[]): Promise<ProcessResult>;

  /**
   * Runs a script of the directory's `package.json` with `npm run <script>`,
   * as the lock refresh runs npm: through `cmd.exe` on Windows, and stopped
   * after 5 minutes elsewhere.
   *
   * @param directory The directory whose `package.json` names the script.
   * @param script The script's name, such as `lock:app`.
   * @param hiddenVariables The environment variables npm doesn't get;
   * omitted, it gets them all.
   * @returns A promise of npm's exit code and of what it wrote; a script
   * that fails still resolves. It rejects with {@link ProcessException} if
   * the program cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * (await new Npm(new ProcessRunner(), process.cwd()).runScriptAsync(process.cwd(), "lock:app")).isSuccessful; // true when the script succeeds
   * ```
   */
  public runScriptAsync(directory: string, script: string, hiddenVariables?: readonly string[]): Promise<ProcessResult>;

  /**
   * Views a field of a package or a version as JSON with `npm view <specifier>
   * <field> --json --prefer-online`, run in a directory, so the registries its
   * own npm configuration names answer, without the hidden variables; on
   * Windows, through `cmd.exe`.
   *
   * @param directory The directory npm runs in, such as a dependent's
   * checkout.
   * @param specifier The package, such as `@noldova/a`, or one of its
   * versions, such as `@noldova/a@0.0.4`.
   * @param field The field, such as `peerDependencies` or `versions`.
   * @param hiddenVariables The environment variables npm doesn't get, such as
   * a credential meant for something else; omitted, it gets them all.
   * @returns A promise of how `npm view` ended: on success, its output is the
   * field's value as JSON, empty when the version or the field doesn't exist.
   * It rejects with {@link ProcessException} if the program cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const npm = new Npm(new ProcessRunner(), process.cwd());
   * const result = await npm.viewInAsync("/tmp/dependent", "@noldova/a@0.0.4", "peerDependencies");
   * JSON.parse(result.output); // { "@noldova/b": "0.0.4" } when that version has that peer
   * ```
   */
  public viewInAsync(directory: string, specifier: string, field: string, hiddenVariables?: readonly string[]): Promise<ProcessResult>;

  /**
   * Reads the version of the npm that runs, with `npm --version`, or on
   * Windows `cmd.exe /d /s /c "npm.cmd --version"`, a fixed command.
   *
   * @returns A promise of the version, such as `11.19.0`. It rejects with
   * {@link ProcessException} if npm cannot start or fails.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * await new Npm(new ProcessRunner(), process.cwd()).readVersionAsync(); // "11.19.0"
   * ```
   */
  public readVersionAsync(): Promise<string>;

  /**
   * Packs a built package with `npm pack --silent --pack-destination`, run
   * by Node.js from `npm_execpath`.
   *
   * @param directory The built package's folder.
   * @param destination The folder the archive is written to.
   * @returns A promise of how `npm pack` ended. It throws
   * {@link BuildException} when `npm_execpath` is not set, as outside an npm
   * script, and rejects with {@link ProcessException} if Node.js cannot
   * start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * (await new Npm(new ProcessRunner(), process.cwd()).packAsync("_build/packages/noldova.example", "_packages")).isSuccessful; // true
   * ```
   */
  public packAsync(directory: string, destination: string): Promise<ProcessResult>;

  /**
   * Installs built archives in the working directory and saves them in its
   * `package.json`, with `npm install --ignore-scripts`, run by Node.js from
   * `npm_execpath`.
   *
   * @param archivePaths The archives, such as
   * `./_packages/noldova-example-0.0.5.tgz`.
   * @returns A promise of how `npm install` ended. It throws
   * {@link BuildException} when `npm_execpath` is not set, and rejects with
   * {@link ProcessException} if Node.js cannot start.
   * @example
   * ```ts
   * import { Npm, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * (await new Npm(new ProcessRunner(), process.cwd()).installArchivesAsync(["./_packages/noldova-example-0.0.5.tgz"])).isSuccessful; // true
   * ```
   */
  public installArchivesAsync(archivePaths: readonly string[]): Promise<ProcessResult>;

  /**
   * Tells whether a text is a registry the steps take: an `https` URL
   * without credentials, a query or a fragment.
   *
   * @param text The text, such as a step's value.
   * @returns `true` when the text is such a URL.
   * @example
   * ```ts
   * import { Npm } from "@noldova/tools.pipelines";
   *
   * Npm.isRegistry("https://registry.npmjs.org/"); // true
   * Npm.isRegistry("https://registry.npmjs.org/?token=x"); // false
   * ```
   */
  public static isRegistry(text: string): boolean;
}

/**
 * Runs the TypeScript compiler a repository installs, so a build compiles
 * with the version the repository pins.
 */
export declare class TypeScript {
  /**
   * The repository's root, as the constructor got it.
   */
  public readonly workingDirectory: string;

  /**
   * Creates the runner.
   *
   * @param processRunner What runs the compiler.
   * @param workingDirectory The repository's root, where `typescript` is
   * installed.
   * @example
   * ```ts
   * import { ProcessRunner, TypeScript } from "@noldova/tools.pipelines";
   *
   * const typeScript = new TypeScript(new ProcessRunner(), process.cwd());
   * ```
   */
  public constructor(processRunner: ProcessRunner, workingDirectory: string);

  /**
   * Compiles a TypeScript project with `tsc --pretty --project`.
   *
   * @param projectPath The project's `tsconfig.json`, from the repository's
   * root.
   * @returns A promise of how the compiler ended, with what it wrote. It
   * throws {@link BuildException} when `typescript` is not installed, and
   * rejects with {@link ProcessException} if Node.js cannot start.
   * @example
   * ```ts
   * import { ProcessRunner, TypeScript } from "@noldova/tools.pipelines";
   *
   * (await new TypeScript(new ProcessRunner(), process.cwd()).compileAsync("src/noldova.example/src/tsconfig.json")).isSuccessful; // true
   * ```
   */
  public compileAsync(projectPath: string): Promise<ProcessResult>;
}

/**
 * The step that checks a release's source before anything is built or
 * published: `source <version> <commit>`. It succeeds only when the version
 * is a version, the commit is a full commit id that the clone holds, the
 * commit is on `origin/main`, and the `version.json` at the commit's root is
 * a JSON object whose `version` is that version.
 */
export declare class SourceStep implements IStep {
  /**
   * The step's name, `"source"`.
   */
  public readonly name: string;

  /**
   * The values the step takes, `"<version> <commit>"`.
   */
  public readonly usage: string;

  /**
   * Creates the step over a clone.
   *
   * @param git The reader of the clone, which has fetched `origin/main` with
   * its history.
   * @example
   * ```ts
   * import { Git, ProcessRunner, SourceStep } from "@noldova/tools.pipelines";
   *
   * const step = new SourceStep(new Git(new ProcessRunner(), process.cwd()));
   * step.name; // "source"
   * ```
   */
  public constructor(git: Git);

  /**
   * Checks the release's source.
   *
   * @param values The version, such as `0.0.4`, and the commit's full id,
   * 40 lowercase hexadecimal digits.
   * @returns A promise of the result: succeeded, such as
   * `Commit 225059f… is on origin/main, and its version.json holds 0.0.4.`,
   * or failed with the first thing that is wrong, checked in this order: not
   * two values, a version that is not a version, a commit that is not a full
   * id, a commit the clone does not hold, a clone without `origin/main`, a
   * commit not on it, a commit without `version.json`, and a `version` other
   * than the one given. It rejects with `JsonException`, from
   * `@noldova/context.json`, if `version.json` is not a JSON object with a
   * `version` text, and with {@link ProcessException} if git cannot start or
   * fails otherwise.
   * @example
   * ```ts
   * import { Git, ProcessRunner, SourceStep } from "@noldova/tools.pipelines";
   *
   * const step = new SourceStep(new Git(new ProcessRunner(), process.cwd()));
   * const result = await step.runAsync(["0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"]);
   * result.isSuccessful; // true when that commit is on main and holds 0.0.4
   * (await step.runAsync(["0.0.4"])).message; // "The source step takes <version> <commit>."
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that checks a release's archives before anything is published:
 * `archive <folder> <version> <commit> <scope>`. The packages it expects are
 * the commit's `package.json` files under `src/`, outside `tests/` folders,
 * that are not `"private": true`. It succeeds only when the checkout is at
 * the commit, and the folder holds exactly one archive for each package at
 * the version, named as `npm pack` names it, whose `package/package.json`
 * has the package's name, inside the scope, the version, and the commit as
 * its `gitHead`, is not `"private": true`, has a `license`, lists any
 * expected package under `dependencies` at exactly the version, and lists any
 * under `peerDependencies` in the range from the version to the next minor
 * one, such as `>=0.0.9 <0.1.0`. Each archive must also hold `package/LICENSE`, and no
 * file of a kind that holds credentials: `.npmrc`, `.netrc`, `.env` or
 * `.env.<name>`, `id_rsa`, `id_dsa`, `id_ecdsa`, `id_ed25519`, or a name
 * ending in `.pem`, `.key`, `.p12` or `.pfx`, such as `.key` itself, in any
 * folder and whatever its case. When those checks pass, the step asks the
 * build which files it copies into the packages, with
 * {@link Npm.listCopiesAsync}, and each archive must hold every copy into its
 * package as a file with the same bytes as its source, neither of them a
 * symbolic link or under one.
 */
export declare class ArchiveStep implements IStep {
  /**
   * The step's name, `"archive"`.
   */
  public readonly name: string;

  /**
   * The values the step takes, `"<folder> <version> <commit> <scope>"`.
   */
  public readonly usage: string;

  /**
   * Creates the step over a clone, an archive reader and the build.
   *
   * @param git The reader of the clone whose checkout the archives were
   * packed from.
   * @param tar The reader of the archives.
   * @param npm The runner of the build that packed the archives, working in
   * the clone's root.
   * @example
   * ```ts
   * import { ArchiveStep, Git, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const step = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
   * step.name; // "archive"
   * ```
   */
  public constructor(git: Git, tar: Tar, npm: Npm);

  /**
   * Checks the release's archives.
   *
   * @param values The folder of archives, such as `archives`; the version,
   * such as `0.0.4`; the commit's full id, 40 lowercase hexadecimal digits;
   * and the scope, such as `@noldova`.
   * @returns A promise of the result. It succeeds with one line for each
   * archive, such as
   * `noldova-tools.pipelines-0.0.4.tgz: @noldova/tools.pipelines@0.0.4 from commit 225059f…`.
   * It fails with the first of these that is wrong: not four values, a
   * version that is not a version, a commit that is not a full id, a scope
   * that is not `@` and a lowercase name, a checkout at another commit, a
   * folder that does not exist, a commit without a package to publish, and
   * packages that depend on each other in a cycle, naming those it can't put
   * after their dependencies.
   * Otherwise it fails with one line for each problem with the archives: an
   * archive missing, a file that is not an expected archive, an archive
   * `tar` cannot read the manifest of, with `tar`'s exit code and message,
   * and a manifest with another name, a name outside the scope, another
   * version, no `gitHead` or another one, `"private": true`, no `license`
   * or an empty one, an expected package under `dependencies`
   * at anything but exactly the version, or one under `peerDependencies` in
   * any range but `>=<version> <next minor>`, an archive `tar` cannot list the
   * files of, with `tar`'s exit code and message, a file of a kind that holds
   * credentials, and no `package/LICENSE`. When the archives pass, it asks
   * the build for its copies and adds a line, such as
   * `Each of the 2 files the build copies in matches its source.`, or
   * `The build copies no file into a package.`; it fails when the build
   * cannot list them, with npm's exit code and message, or when its output
   * does not end with the line `end of copies`, or with one line for each
   * line before it that is not three fields, a path that is absolute, holds
   * `\`, or an empty, `.` or `..` part, or a package without an archive;
   * otherwise with one line for each source that is a symbolic link or under
   * one, or not a file, archive `tar` cannot extract, with `tar`'s exit code
   * and message, and copy the archive lacks, that is a symbolic link or under
   * one, that is not a file, or whose bytes differ. It rejects with
   * `JsonException`,
   * from `@noldova/context.json`, if a `package.json` the step reads is not
   * a JSON object, lacks a `name` or `version` text where it needs one, has
   * a `gitHead` or a `license` that is not a text, or
   * has a `private` that is not `true` or `false` or `dependencies` that are
   * not an object of texts, and with {@link ProcessException} if git or
   * `tar` cannot start or git fails otherwise.
   * @example
   * ```ts
   * import { ArchiveStep, Git, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const step = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
   * const result = await step.runAsync(["archives", "0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8", "@noldova"]);
   * result.isSuccessful; // true when the folder holds exactly the packages at 0.0.4
   * (await step.runAsync(["archives"])).message; // "The archive step takes <folder> <version> <commit> <scope>."
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;

  /**
   * Checks the release's archives as {@link ArchiveStep.runAsync} does,
   * except for the build's copies, and gives the archives it checked with the
   * result, for a step that goes on to use them.
   *
   * @param values The same values as {@link ArchiveStep.runAsync}.
   * @returns A promise of the check: the result, and when it succeeded, each
   * expected package with its archive, in the order to publish them: each time, the first package by name
   * whose dependencies, through `dependencies` or `peerDependencies`, are published. It rejects as
   * {@link ArchiveStep.runAsync} does.
   * @example
   * ```ts
   * import { ArchiveStep, Git, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const step = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
   * const check = await step.checkAsync(["archives", "0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8", "@noldova"]);
   * check.archives.map(t => t.packageName); // ["@noldova/tools.pipelines"] when the check succeeded
   * ```
   */
  public checkAsync(values: readonly string[]): Promise<ArchiveCheck>;

  /**
   * Reads the names of the packages the step expects at a commit: those of
   * its `package.json` files under `src/`, outside `tests/` folders, that are
   * not `"private": true`.
   *
   * @param commit The commit's full id.
   * @returns A promise of the names, sorted, and empty when there is none. It
   * rejects with `JsonException` and {@link ProcessException} as
   * {@link ArchiveStep.runAsync} does.
   * @example
   * ```ts
   * import { ArchiveStep, Git, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const step = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
   * const names = await step.readPackageNamesAsync("225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8");
   * names; // ["@noldova/tools.pipelines"]
   * ```
   */
  public readPackageNamesAsync(commit: string): Promise<readonly string[]>;

  /**
   * Reads the manifests of the packages the step expects at a commit, the
   * same packages {@link ArchiveStep.readPackageNamesAsync} names.
   *
   * @param commit The commit's full id.
   * @returns A promise of each package's `package.json`, in the order git
   * lists them, and empty when there is none. It rejects with `JsonException`
   * and {@link ProcessException} as {@link ArchiveStep.runAsync} does.
   * @example
   * ```ts
   * import { ArchiveStep, Git, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const step = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
   * const manifests = await step.readPackageManifestsAsync("225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8");
   * manifests.map(t => t.readString("name")); // ["@noldova/tools.pipelines"]
   * ```
   */
  public readPackageManifestsAsync(commit: string): Promise<readonly JsonReader[]>;

  /**
   * Reads the ids of the modules a commit releases: the `id` of each
   * `module.json` file under `src/`, outside `tests/` folders.
   *
   * @param commit The commit's full id.
   * @returns A promise of the ids, sorted, and empty when there is none. It
   * rejects with `JsonException` when a `module.json` is not a JSON object
   * with an `id` text, and with {@link ProcessException} as
   * {@link ArchiveStep.runAsync} does.
   * @example
   * ```ts
   * import { ArchiveStep, Git, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const step = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
   * const ids = await step.readModuleIdsAsync("225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8");
   * ids; // ["example"]
   * ```
   */
  public readModuleIdsAsync(commit: string): Promise<readonly string[]>;
}

/**
 * The step that publishes a release's archives:
 * `publish <folder> <version> <commit> <scope> <registry> <access>`. It runs
 * {@link ArchiveStep}'s checks first, except the build's copies, then
 * publishes each package whose version the registry doesn't have, again when
 * Sigstore's transparency log fails it, and waits until the registry serves
 * each version it published with the same archive.
 */
export declare class PublishStep implements IStep {
  /**
   * The step's name, `"publish"`.
   */
  public readonly name: string;

  /**
   * The values the step takes,
   * `"<folder> <version> <commit> <scope> <registry> <access>"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param archiveStep The step that checks the archives first.
   * @param npm The runner of `npm`, which publishes and reads the registry.
   * @param waitMilliseconds How long the step waits, after its last publish,
   * for the registry to serve every version it published; 10 minutes by
   * default.
   * @param retryMilliseconds How long the step waits between two reads of
   * the registry while it waits; 10 seconds by default.
   * @param againMilliseconds How long the step waits before it runs a publish
   * that failed on Sigstore's transparency log again, times the attempts so
   * far; 30 seconds by default, so 30, 60 and 90 seconds over four attempts.
   * @example
   * ```ts
   * import { ArchiveStep, Git, Npm, ProcessRunner, PublishStep, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const archiveStep = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
   * const step = new PublishStep(archiveStep, new Npm(processRunner, process.cwd()));
   * step.name; // "publish"
   * ```
   */
  public constructor(archiveStep: ArchiveStep, npm: Npm, waitMilliseconds?: number, retryMilliseconds?: number, againMilliseconds?: number);

  /**
   * Publishes the release's archives.
   *
   * @param values The archive step's four values, then the registry, an
   * `https` URL without credentials, a query or a fragment, such as
   * `https://registry.npmjs.org/`, and the access, `public` or `restricted`.
   * A release is published under the `latest` dist-tag, and a nightly
   * version under `nightly`; a nightly version must be newer than both.
   * @returns A promise of the result. It succeeds with one line for each
   * package, such as `@noldova/tools.pipelines@0.0.4 published.` or
   * `@noldova/tools.pipelines@0.0.4 is already published from this archive.`
   * It fails with the first of these that is wrong, publishing nothing: not
   * six values, a registry or an access that is not one, or the archive
   * step's failure. Otherwise, before it publishes anything, it fails with
   * one line for each version the registry already has from another
   * archive, each version not newer than the version a tag it must pass
   * points to, and each
   * read of the registry that fails, with `npm`'s exit code and message.
   * After that, it publishes the archives in the check's order, each after
   * the packages it depends on, and stops at the first publish that fails,
   * so no package that depends on it is published; it still waits for the versions it published before
   * it, and fails with a line for that publish, with `npm`'s exit code and
   * message without the archive's file listing, its `npm notice` lines from
   * `Tarball Contents` through `total files`, or its empty `npm notice`
   * lines, and for each version the registry does not serve in time or
   * serves from another archive. A URL's credentials, query and fragment in
   * `npm`'s message are left out of the line. It rejects as {@link ArchiveStep.runAsync} does,
   * and with {@link ProcessException} if `npm` cannot start.
   * @example
   * ```ts
   * import { ArchiveStep, Git, Npm, ProcessRunner, PublishStep, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const archiveStep = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
   * const step = new PublishStep(archiveStep, new Npm(processRunner, process.cwd()));
   * const result = await step.runAsync(["archives", "0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8", "@noldova", "https://registry.npmjs.org/", "public"]);
   * result.isSuccessful; // true when every package's 0.0.4 is published and served
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that works out a nightly build's version: `nightly <commit> <registry>`.
 * It prints the version when `main` has changed since the packages' last
 * nightly versions, and nothing otherwise, so a pipeline publishes a nightly
 * build only when there is something new.
 */
export declare class NightlyStep implements IStep {
  /**
   * The step's name, `"nightly"`.
   */
  public readonly name: string;

  /**
   * The values the step takes, `"<commit> <registry>"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param git The reader of the clone that holds the commit.
   * @param archiveStep The step whose expected packages the step looks up.
   * @param npm The runner of `npm`, which reads the registry.
   * @param readNow The clock the step takes the date from; the current time
   * by default.
   * @example
   * ```ts
   * import { ArchiveStep, Git, NightlyStep, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const git = new Git(processRunner, process.cwd());
   * const npm = new Npm(processRunner, process.cwd());
   * const step = new NightlyStep(git, new ArchiveStep(git, new Tar(processRunner), npm), npm);
   * step.name; // "nightly"
   * ```
   */
  public constructor(git: Git, archiveStep: ArchiveStep, npm: Npm, readNow?: () => Date);

  /**
   * Works out the nightly version.
   *
   * @param values The commit's full id, 40 lowercase hexadecimal digits, and
   * the registry, an `https` URL without credentials, a query or a fragment,
   * such as `https://registry.npmjs.org/`.
   * @returns A promise of the result. It succeeds with the version alone,
   * the release in `version.json` at the commit with one more patch and the
   * UTC date, such as `0.0.5-nightly.20261102` for `0.0.4` on November 2,
   * 2026. It succeeds with an empty message when the last nightly version of
   * every package the archive step expects has the commit as its `gitHead`,
   * or is from the same UTC date. It fails with the first of these that is
   * wrong: not two values, a commit that is not a full id, a registry that is
   * not one, a commit the clone does not hold, a clone without `origin/main`,
   * a commit not on it, a commit without `version.json`, a `version` that is
   * not a release version, and a commit without a package to publish.
   * Otherwise it fails with one line for each read of the registry that
   * fails, with `npm`'s exit code and message, and for each `nightly`
   * dist-tag that is not a version, or with one line naming the packages
   * whose last nightly version is from the same UTC date when only some are.
   * It rejects with `JsonException`, from `@noldova/context.json`, if
   * `version.json` is not a JSON object with a `version` text, and as
   * {@link ArchiveStep.readPackageNamesAsync} does.
   * @example
   * ```ts
   * import { ArchiveStep, Git, NightlyStep, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const git = new Git(processRunner, process.cwd());
   * const npm = new Npm(processRunner, process.cwd());
   * const step = new NightlyStep(git, new ArchiveStep(git, new Tar(processRunner), npm), npm);
   * const result = await step.runAsync(["225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8", "https://registry.npmjs.org/"]);
   * result.message; // "0.0.5-nightly.20261102", or "" when nothing changed
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that keeps a registry's newest versions after a release:
 * `prune <version> <commit> <scope> <registry> <keep-versions>`. Through
 * the host's {@link IRegistryHost}, it deletes each package's older release
 * versions, keeping the newest and every version a lock file the host reads
 * holds; it runs only on the host's registry, never on npm's, and deletes
 * nothing unless the release is every package's newest and every lock file
 * could be read.
 */
export declare class PruneStep implements IStep {
  /**
   * The step's name, `"prune"`.
   */
  public readonly name: string;

  /**
   * The values the step takes,
   * `"<version> <commit> <scope> <registry> <keep-versions>"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param git The reader of the clone that holds the commit.
   * @param archiveStep The step whose expected packages the step prunes.
   * @param registryHost How the step lists and deletes versions on the
   * registry, and reads the lock files whose versions it keeps.
   * @example
   * ```ts
   * import { ArchiveStep, Git, type IRegistryHost, Npm, ProcessRunner, PruneStep, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const git = new Git(processRunner, process.cwd());
   * const host: IRegistryHost = {
   *   registry: "https://npm.pkg.github.com/",
   *   readVersionsAsync: async () => [],
   *   deleteVersionAsync: async () => true,
   *   readLockFilesAsync: async () => new Map()
   * };
   * const step = new PruneStep(git, new ArchiveStep(git, new Tar(processRunner), new Npm(processRunner, process.cwd())), host);
   * step.name; // "prune"
   * ```
   */
  public constructor(git: Git, archiveStep: ArchiveStep, registryHost: IRegistryHost);

  /**
   * Deletes the older release versions of the packages a commit holds.
   *
   * @param values The release version just published, such as `0.0.4`; the
   * commit's full id, 40 lowercase hexadecimal digits; the scope, such as
   * `@noldova`; the registry, an `https` URL without credentials, a query or
   * a fragment, which must be the host's and not npm's; and how many release
   * versions to keep, a whole number above 0 without a leading zero, such as
   * `5`.
   * @returns A promise of the result. It fails with the first of these that
   * is wrong, asking the registry nothing: not five values, a version that
   * is not a version, a nightly version, a commit that is not a full id, a
   * scope that is not `@` and a lowercase name, a registry that is not one,
   * is npm's or is not the host's, a number to keep that is not one, a commit
   * the clone does not hold, a commit without a package to publish, and a
   * package outside the scope. Otherwise it lists every package's versions
   * first, and fails, deleting nothing, with one line for each package whose
   * versions the host could not list and each whose newest release version
   * is not the version. When a package has release versions after the
   * newest it keeps, it reads the host's lock files, and fails, deleting
   * nothing, when the host could not read them or one has no `packages`
   * object, as a lock file of npm 7 or later has. Then it goes through each
   * package's release versions after the newest it keeps, and succeeds with
   * one line for each: it keeps a version any lock file holds under a
   * `node_modules/` path, by its folder's name or the entry's `name`, such
   * as `@noldova/tools.pipelines@0.0.2 kept, since app/package-lock.json
   * locks it.`, and deletes the others, such as
   * `@noldova/tools.pipelines@0.0.1 deleted.` or
   * `@noldova/tools.pipelines@0.0.1 was already deleted.`. It succeeds with
   * one line saying nothing is deleted, without reading the lock files,
   * when no package has more. It stops at the
   * first delete that fails, with the lines before it and the host's
   * answer, or, when the delete rejects with an `Error`, a line naming the
   * version with the error's message. Versions that are not release
   * versions, such as nightly ones, are neither counted nor deleted. It
   * rejects as {@link ArchiveStep.readPackageNamesAsync}, the host's list
   * and its read of the lock files do, and as a delete does that rejects
   * with anything but an `Error`.
   * @example
   * ```ts
   * import { ArchiveStep, Git, type IRegistryHost, Npm, ProcessRunner, PruneStep, Tar } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const git = new Git(processRunner, process.cwd());
   * const versions = new Set(["0.0.1", "0.0.2", "0.0.3"]);
   * const host: IRegistryHost = {
   *   registry: "https://npm.pkg.github.com/",
   *   readVersionsAsync: async () => [...versions],
   *   deleteVersionAsync: async (packageName, version) => versions.delete(version),
   *   readLockFilesAsync: async () => new Map()
   * };
   * const step = new PruneStep(git, new ArchiveStep(git, new Tar(processRunner), new Npm(processRunner, process.cwd())), host);
   * const result = await step.runAsync(["0.0.3", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8", "@noldova", "https://npm.pkg.github.com/", "2"]);
   * result.message; // "@noldova/a@0.0.1 deleted." when the commit holds only @noldova/a
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step a release ends with: it tags the released commit `v<version>`,
 * through the host's {@link ITagHost}, and never moves a tag.
 */
export declare class TagStep implements IStep {
  /**
   * The step's name, `"tag"`.
   */
  public readonly name: string;

  /**
   * The values the step takes, `"<version> <commit>"`.
   */
  public readonly usage: string;

  /**
   * Creates the step over a host's tags.
   *
   * @param tagHost How the step reads and creates a tag on the host.
   * @example
   * ```ts
   * import { type ITagHost, TagStep } from "@noldova/tools.pipelines";
   *
   * const tags = new Map<string, string>();
   * const host: ITagHost = {
   *   readTagAsync: async tag => tags.get(tag) ?? "",
   *   createTagAsync: async (tag, commit) => tags.has(tag) ? false : (tags.set(tag, commit), true)
   * };
   * const step = new TagStep(host);
   * step.name; // "tag"
   * ```
   */
  public constructor(tagHost: ITagHost);

  /**
   * Tags a release's commit with its version.
   *
   * @param values The release version, such as `0.0.4`, and the commit's
   * full id, 40 lowercase hexadecimal digits.
   * @returns A promise of the result. It fails, before asking the host, for
   * values other than two, a version that is not a version, a nightly
   * version, which gets no tag, or a commit that is not a full id. When the
   * host has no `v<version>`, it creates it and succeeds, such as
   * `Tagged commit 225059f… as v0.0.4.`; when the host already has it, such
   * as from another run that made it first, it succeeds if the tag points to
   * the commit, `v0.0.4 already points to commit 225059f….`, and fails,
   * naming both commits, if it points to another. A failed answer of the host
   * is the result as the host gives it.
   * @example
   * ```ts
   * import { type ITagHost, TagStep } from "@noldova/tools.pipelines";
   *
   * const tags = new Map<string, string>();
   * const host: ITagHost = {
   *   readTagAsync: async tag => tags.get(tag) ?? "",
   *   createTagAsync: async (tag, commit) => tags.has(tag) ? false : (tags.set(tag, commit), true)
   * };
   * const step = new TagStep(host);
   * (await step.runAsync(["0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"])).message; // "Tagged commit 225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8 as v0.0.4."
   * (await step.runAsync(["0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"])).message; // "v0.0.4 already points to commit 225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8."
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that checks the line endings of the files a checkout tracks:
 * `line-endings`, which takes no values. It succeeds only when
 * `.gitattributes` at the checkout's root holds the line
 * `* text=auto eol=lf`, and every tracked text file uses LF line endings and
 * ends with exactly one newline. It skips the files that are not text, as
 * {@link TrackedFile.isText} tells.
 */
export declare class LineEndingsStep implements IStep {
  /**
   * The step's name, `"line-endings"`.
   */
  public readonly name: string;

  /**
   * The values the step takes: none, `""`.
   */
  public readonly usage: string;

  /**
   * Creates the step over a checkout.
   *
   * @param git The reader of the clone, whose working directory is the
   * checkout's root, or the folder whose files the step checks.
   * @example
   * ```ts
   * import { Git, LineEndingsStep, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const step = new LineEndingsStep(new Git(new ProcessRunner(), process.cwd()));
   * step.name; // "line-endings"
   * ```
   */
  public constructor(git: Git);

  /**
   * Checks the line endings.
   *
   * @param values None.
   * @returns A promise of the result: succeeded, such as
   * `.gitattributes holds "* text=auto eol=lf", and the 12 tracked text
   * files use LF line endings and end with exactly one newline.`, or failed
   * when values are given, when git lists no tracked file, or with one line
   * for each thing that is wrong, naming the file and the fix: a
   * `.gitattributes` without the line, a file whose committed content has
   * CRLF or mixed line endings, a file the checkout does not hold, a file
   * that does not end with a newline, and a file that ends with a blank
   * line. The line endings come from the committed content, and the files'
   * ends from the checkout, so a pipeline runs the step on a checkout as
   * committed, before anything changes it. It rejects with
   * {@link ProcessException} if git cannot start or fails otherwise, such as
   * outside a clone.
   * @example
   * ```ts
   * import { Git, LineEndingsStep, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * const step = new LineEndingsStep(new Git(new ProcessRunner(), process.cwd()));
   * const result = await step.runAsync([]);
   * result.message; // "\"README.md\" does not end with a newline; add one." when it does not
   * (await step.runAsync(["src"])).message; // "The line-endings step takes no values."
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that checks that a checkout is as committed: `unchanged`, which
 * takes no values. Run after a build and its tests, it finds the tracked
 * files they changed and the files they wrote outside the ignored paths.
 */
export declare class UnchangedStep implements IStep {
  /**
   * The step's name, `"unchanged"`.
   */
  public readonly name: string;

  /**
   * The values the step takes: none, `""`.
   */
  public readonly usage: string;

  /**
   * Creates the step over a checkout.
   *
   * @param git The reader of the clone.
   * @example
   * ```ts
   * import { Git, ProcessRunner, UnchangedStep } from "@noldova/tools.pipelines";
   *
   * const step = new UnchangedStep(new Git(new ProcessRunner(), process.cwd()));
   * step.name; // "unchanged"
   * ```
   */
  public constructor(git: Git);

  /**
   * Checks that the checkout has no changed or untracked file.
   *
   * @param values None.
   * @returns A promise of the result: succeeded,
   * `The checkout has no changed or untracked file.`, when `git status
   * --porcelain` lists nothing, or failed when values are given, or with
   * each path git lists, as it lists them, and how to fix it. It rejects with
   * {@link ProcessException} if git cannot start or fails otherwise, such as
   * outside a clone.
   * @example
   * ```ts
   * import { Git, ProcessRunner, UnchangedStep } from "@noldova/tools.pipelines";
   *
   * const step = new UnchangedStep(new Git(new ProcessRunner(), process.cwd()));
   * (await step.runAsync([])).isSuccessful; // true in a checkout as committed
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that checks the toolchain a job runs:
 * `toolchain <node-version> [<npm-version>]`. It succeeds only when the
 * Node.js that runs it is that version and, when an npm version is given,
 * `npm --version` prints it.
 */
export declare class ToolchainStep implements IStep {
  /**
   * The step's name, `"toolchain"`.
   */
  public readonly name: string;

  /**
   * The values the step takes, `"<node-version> [<npm-version>]"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param npm What reads npm's version.
   * @param nodeVersion The version of the Node.js that runs the step, as
   * `process.version` gives it, such as `v24.21.0`.
   * @example
   * ```ts
   * import { Npm, ProcessRunner, ToolchainStep } from "@noldova/tools.pipelines";
   *
   * const step = new ToolchainStep(new Npm(new ProcessRunner(), process.cwd()), process.version);
   * step.name; // "toolchain"
   * ```
   */
  public constructor(npm: Npm, nodeVersion: string);

  /**
   * Checks the toolchain.
   *
   * @param values The Node.js version, such as `24.21.0`, and optionally
   * the npm version, such as `11.19.0`; each exact, `major.minor.patch`.
   * An empty npm version is the same as none, so a workflow can pass a
   * setting that names none.
   * @returns A promise of the result: succeeded, such as
   * `Node.js v24.21.0 and npm 11.19.0 run this step.`, or failed for no
   * values or more than two, for a version that is not exact, or with one
   * line for each version that differs, naming the version found, the one
   * expected and the fix. It reads npm's version only when one is given, and
   * rejects with {@link ProcessException} if npm cannot start or fails.
   * @example
   * ```ts
   * import { Npm, ProcessRunner, ToolchainStep } from "@noldova/tools.pipelines";
   *
   * const step = new ToolchainStep(new Npm(new ProcessRunner(), process.cwd()), "v24.20.0");
   * (await step.runAsync(["24.21.0"])).message; // "Node.js v24.20.0 runs this step, not v24.21.0; set up Node.js 24.21.0 before it."
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that checks a build is reproducible: `reproducible <folder>`.
 * Run after the build in a checkout, it builds the checkout's commit again in
 * a worktree in a new temporary folder, with `npm run build`, and succeeds
 * only when both builds' `<folder>` hold the same `.tgz` archives, byte for
 * byte, so that rerunning a release publishes nothing new.
 */
export declare class ReproducibleStep implements IStep {
  /**
   * The step's name, `"reproducible"`.
   */
  public readonly name: string;

  /**
   * The values the step takes, `"<folder>"`.
   */
  public readonly usage: string;

  /**
   * Creates the step over a checkout.
   *
   * @param git The reader of the clone, whose working directory is the
   * checkout's root.
   * @param npm What runs the second build.
   * @param temporaryRoot The folder the step makes its temporary folder in,
   * such as one the pipeline host empties after each job, so a run that is
   * cancelled leaves nothing behind. Omitted or empty, it is `os.tmpdir()`.
   * @example
   * ```ts
   * import { Git, Npm, ProcessRunner, ReproducibleStep } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const step = new ReproducibleStep(new Git(processRunner, process.cwd()), new Npm(processRunner, process.cwd()));
   * step.name; // "reproducible"
   * ```
   */
  public constructor(git: Git, npm: Npm, temporaryRoot?: string);

  /**
   * Builds the commit again and compares the archives.
   *
   * @param values The folder the build packs its archives into, as a path
   * from the checkout's root, such as `_packages`.
   * @returns A promise of the result: succeeded, listing each archive with
   * its SHA-512, or failed for any number of values but one, for a folder
   * that is absolute, outside the checkout or the checkout itself, a missing
   * folder or one without archives, a second build that
   * fails, with npm's exit code and error output, or with one line for each
   * archive that differs or is in only one build. It removes the worktree and
   * its folder whether it succeeds or fails, and rejects with
   * {@link ProcessException} if git or npm cannot start, or git fails, such
   * as outside a clone.
   * @example
   * ```ts
   * import { Git, Npm, ProcessRunner, ReproducibleStep } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const step = new ReproducibleStep(new Git(processRunner, process.cwd()), new Npm(processRunner, process.cwd()));
   * (await step.runAsync(["_packages"])).isSuccessful; // true when the second build packs the same archives
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that moves the repositories that pin a release's packages:
 * `dependents <version> <commit>`. Run from a checkout of the released
 * commit after the release publishes, it reads the packages the commit
 * releases, as the {@link ArchiveStep} does, and checks out each repository
 * the {@link IUpdateHost} lists. In a repository whose tracked `package.json`
 * files pin any of those packages exactly at an older version, it moves each
 * such pin to the version, removes from every tracked `package-lock.json`
 * the moved packages, what is nested under them and the entries that depend
 * on them, keeps every other entry unless a package it resolves again needs
 * it to change, and has {@link Npm.lockAsync} resolve what it removed,
 * without the host's credential variables, so a package the old lock keeps
 * at an older version can't hold the moved pins back; it then commits,
 * pushes the branch `pipelines/update-<source>` and proposes it, with the
 * moved pins and the release's notes in its description. It reads what
 * each released package depends on and needs as a peer from the package as
 * the registry serves it at the release, with {@link Npm.viewManifestAsync},
 * since a published package can take as a peer range what its source pins
 * exactly. Before it checks out any repository, it waits until the registry
 * serves every released package's archive, with
 * {@link Npm.fetchArchiveAsync}, since a registry can serve a version's
 * manifest before its archive, and a dependent's checks install it as soon as
 * its pull request opens. When a released
 * package needs another package as a peer at an exact version, it moves the
 * repository's exact pins of that package too, when older, and names in the
 * description the released package that needs each. It then follows the
 * moved packages through the registries the repository's own npm
 * configuration names, with {@link Npm.viewInAsync}, until nothing more
 * moves: an exact pin, as a dependency or a dev dependency, older than an
 * exact peer a moved package's new version needs moves to that version, and
 * an exact pin whose version needs a moved package at another exact version
 * moves to its first later version whose exact peers are the moved
 * versions; the description names the package that required each. It
 * leaves the pins of packages the repository's own manifests name, which its
 * own next release moves. When a pin is newer than an exact peer a moved
 * package needs, a moved package needs another at a version other than the
 * one it moved to, or no such version exists, it leaves the repository as it
 * is and names each such pin, without failing it. Before it relocks,
 * it leaves a repository as it is when any of its lock files holds another
 * package that needs one of the moved packages at another exact version, as
 * a peer, and names each such package, since npm couldn't install the moved
 * pins until that package accepts them; after, it leaves it as it is,
 * without chasing further, when a relocked lock file still holds a
 * package whose exact peer differs from the version it locks, or a moved
 * package at another version under another package's `node_modules`. A lock folder
 * whose `package.json` pins exactly a package one of the repository's own
 * tracked manifests names, while its lock holds no entry for it, as when the
 * repository locks its own unpublished packages from its built archives, is
 * relocked without asking a registry for it: that package, and each own
 * package its manifest reaches by dependency or optional dependency, resolves
 * from a stand-in archive holding only a manifest with the tracked manifest's
 * dependencies and optional dependencies on other packages and no peers, so
 * npm installs no peer for an own package, as a lock made with
 * `--legacy-peer-deps` holds none; the
 * lock then leaves out every entry at or under an own package, and its root
 * entry keeps the folder's pins. When more than one tracked manifest names
 * such a package, or when that relock drops an entry the old lock marks as a
 * peer and no moved package's locked entry names, it leaves the repository as
 * it is and names them, without failing it. When the branch
 * exists, it replaces it only when the branch is at a commit of its own, made
 * by the same committer with its title, and otherwise fails that repository,
 * so nobody's commits are lost; a commit of its own whose title names a newer
 * version is left as it is and reported, so a rerun of an older release keeps
 * the newer proposal. A repository that pins none of them is left
 * as it is, and so is one with no commits, which it reports as pinning none
 * of them without asking whether it relocks itself. It first checks out every repository and asks
 * {@link IUpdateHost.startRelockAsync} whether each relocks itself, starting
 * every such relock, and then finishes the repositories in order; for one
 * that relocks itself, it reads with {@link IUpdateHost.readRelockAsync} the
 * line the repository's {@link RelockStep} wrote, or the files it changed,
 * which it writes into its checkout, each a tracked `package.json` or
 * `package-lock.json`, and commits, pushes and proposes them as above; any
 * other file, and a relock of a commit other than the one it checked out,
 * fails that repository. In a repository whose pins moved, either way, it
 * also moves each entry of a tracked `module.json`'s `dependencies` and
 * `optionalDependencies` that names a module the commit releases, by the id
 * {@link ArchiveStep.readModuleIdsAsync} reads, at an older exact version,
 * to the version, and lists each such move in the description as it lists
 * the pins; a range and a newer or equal version stay. When the commit
 * releases `@noldova/desktop.runtime`, it also writes
 * `>=<version> <next version that may break modules>`, the next minor below
 * 1.0 and the next major from 1.0, in place of each `>=<lowest> <first refused>`
 * range older than the release in a tracked `module.json`'s `noldovaDesktop`
 * and, before it relocks, in a tracked `package.json`'s value for a released
 * package, and lists each such move too.
 */
export declare class DependentsStep implements IStep {
  /**
   * The step's name, `"dependents"`.
   */
  public readonly name: string;

  /**
   * The values the step takes, `"<version> <commit>"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param archiveStep What reads the packages the commit releases, over the
   * checkout of that commit.
   * @param updateHost What lists, checks out, pushes to and proposes in the
   * repositories.
   * @param processRunner What runs git in each repository's clone.
   * @param npm What refreshes the lock files.
   * @param temporaryRoot The folder the step makes its temporary folder in,
   * such as one the pipeline host empties after each job. Omitted or empty,
   * it is `os.tmpdir()`.
   * @param output Where each repository's line is written as soon as that
   * repository is done, as a success or a failure, so a run stopped partway
   * still shows the repositories it finished; the result's message then holds
   * only the summary. Omitted, the lines are in the result's message.
   * @param viewAttempts How many times the step asks the registry for a
   * released package's manifest while it answers that it doesn't have the
   * version yet, before it fails naming the package and version. Omitted, 6.
   * @param retryMilliseconds How long the step waits between those tries,
   * and between those for an archive. Omitted, 10 seconds.
   * @param archiveWaitMilliseconds How long the step waits, in all, for the
   * registry to serve the released packages' archives, asking for each with
   * {@link Npm.fetchArchiveAsync} while npm answers `E404` or `ETARGET`, before it fails
   * naming the package whose archive it doesn't serve. Omitted, 10 minutes.
   * @example
   * ```ts
   * import { ArchiveStep, DependentsStep, Git, type IUpdateHost, Npm, ProcessRunner, Tar } from "@noldova/tools.pipelines";
   *
   * declare const host: IUpdateHost;
   * const processRunner = new ProcessRunner();
   * const archiveStep = new ArchiveStep(new Git(processRunner, process.cwd()), new Tar(processRunner), new Npm(processRunner, process.cwd()));
   * const step = new DependentsStep(archiveStep, host, processRunner, new Npm(processRunner, process.cwd()));
   * step.name; // "dependents"
   * ```
   */
  public constructor(archiveStep: ArchiveStep, updateHost: IUpdateHost, processRunner: ProcessRunner, npm: Npm, temporaryRoot?: string, output?: IStepOutput, viewAttempts?: number, retryMilliseconds?: number,
    archiveWaitMilliseconds?: number);

  /**
   * Moves the pins in every repository that has them.
   *
   * @param values The version, a release version such as `0.0.4`, and the
   * full id of the commit it was released from.
   * @returns A promise of the result, with a line for each repository, or,
   * given an output, only the summary: the proposal's address and how many
   * pins moved, that it pins none, which locked packages hold it at its pins,
   * or why it failed. It fails for any number of values but two, a version that isn't
   * one or is a nightly, a commit that isn't a full id, a commit that
   * releases no package, what the host can't answer, a released package
   * whose archive the registry doesn't serve within the wait, or that npm
   * fails to fetch for any reason but `E404` or `ETARGET`, and when any
   * repository is left at its pins or fails, after trying every other; its
   * message then starts by saying the packages are published and how many
   * repositories are left at their pins, followed by every repository's line,
   * or, given an output, only the lines of those left. A repository is left
   * at its pins when a pin can't take what the release moves, such as a pin
   * outside the exact version or the peer range a released package names,
   * or another pinned package that needs an outside package's old version
   * and has no later version that needs the new one; an error in one repository,
   * such as git failing, is that repository's line. It removes its temporary
   * folder whether it succeeds or fails, and rejects with
   * {@link ProcessException} if git cannot start or fails while it reads the
   * released commit.
   * @example
   * ```ts
   * (await step.runAsync(["0.0.4", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"])).message;
   * // Looked for exact pins of @noldova/tools.pipelines, @noldova/tools.pipelines.github older than 0.0.4 in 2 repositories:
   * // noldova-com/example: moved 2 pins in https://github.com/noldova-com/example/pull/7
   * // noldova-com/sample: pins none of them below 0.0.4.
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * What a repository's own relock wrote: the commit it ran at, the moved pins, a line for each
 * relocked lock file, and the text of each tracked `package.json` and
 * `package-lock.json` that changed.
 */
export declare class RelockedFiles {
  /**
   * The full id of the commit the relock ran at.
   */
  public readonly commit: string;

  /**
   * The moved pins, each as the proposal's description lists it.
   */
  public readonly moves: readonly string[];

  /**
   * A line for each relocked lock file, saying how it was relocked.
   */
  public readonly lockLines: readonly string[];

  /**
   * The text of each file that changed, by its path in the repository.
   */
  public readonly files: Readonly<Record<string, string>>;

  /**
   * Creates the result.
   *
   * @param commit The commit the relock ran at.
   * @param moves The moved pins.
   * @param lockLines The lock files' lines.
   * @param files The changed files' text, by path.
   */
  public constructor(commit: string, moves: readonly string[], lockLines: readonly string[], files: Readonly<Record<string, string>>);

  /**
   * Writes a result, or a repository's line, as the JSON the relock step's
   * result file holds. A line is marked as written by a relock step that
   * fails a repository left at its pins.
   *
   * @param relocked The result, or the line as a {@link StepResult}.
   * @returns The JSON.
   * @example
   * ```ts
   * import { RelockedFiles, StepResult } from "@noldova/tools.pipelines";
   *
   * RelockedFiles.format(StepResult.succeeded("noldova-com/example: pins none of them below 0.0.4."));
   * // {"isSuccessful":true,"message":"noldova-com/example: pins none of them below 0.0.4.","failsWhenLeft":true}
   * ```
   */
  public static format(relocked: StepResult | RelockedFiles): string;

  /**
   * Reads what {@link format} wrote.
   *
   * @param text The JSON.
   * @returns The result, or the repository's line as a {@link StepResult}
   * that succeeded or failed as it did. A line that succeeded without the
   * mark {@link format} writes came from an older relock step, which also
   * reports a repository left at its pins as a success, so it comes back
   * failed and says so. It throws when the text isn't such JSON.
   */
  public static parse(text: string): StepResult | RelockedFiles;
}

/**
 * The step a repository runs to relock itself for a release:
 * `relock <repository> <request> <result file> [<lock file>=<npm script>...]`.
 * Run in the repository's own checkout, prepared as its own build does, it
 * moves the pins and relocks as the {@link DependentsStep} does in its
 * checkout, with the repository's own npm configuration and credentials,
 * and writes the result file, which {@link RelockedFiles.parse} reads,
 * without committing or pushing. Each `<lock file>=<npm script>` relocks
 * that tracked lock file with {@link Npm.runScriptAsync} at the checkout's
 * root instead, after its moved entries are removed and every other lock
 * file is relocked, and without stand-in archives, for a lock the
 * repository makes its own way. A script that fails is reported with its
 * standard error, or the last 10 lines of its standard output when
 * standard error is empty.
 */
export declare class RelockStep implements IStep {
  /**
   * The step's name, `"relock"`.
   */
  public readonly name: string;

  /**
   * The values the step takes,
   * `"<repository> <request> <result file> [<lock file>=<npm script>...]"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param processRunner What runs git in the checkout.
   * @param npm What views packages, refreshes the lock files and runs the
   * lock scripts.
   * @param workingDirectory The checkout, which the result file's path is
   * relative to.
   * @example
   * ```ts
   * import { Npm, ProcessRunner, RelockStep } from "@noldova/tools.pipelines";
   *
   * const processRunner = new ProcessRunner();
   * const step = new RelockStep(processRunner, new Npm(processRunner, process.cwd()), process.cwd());
   * step.name; // "relock"
   * ```
   */
  public constructor(processRunner: ProcessRunner, npm: Npm, workingDirectory: string);

  /**
   * Relocks the checkout and writes the result file.
   *
   * @param values The repository's full name, the release as the
   * {@link DependentsStep} sends it, the result file's path, and any lock
   * scripts.
   * @returns A promise of the result, which says how many pins moved and
   * files changed, or holds the repository's line. It fails, writing
   * nothing, for fewer than three values and for a lock script that isn't
   * `<lock file>=<npm script>`, with a script name of letters, digits and
   * `:`, `.`, `_` and `-`, or names a lock file twice; a lock script for an
   * untracked lock file, a failed relock and an error, such as npm failing,
   * are a failed line in the file, and the step succeeds. It throws when
   * the request isn't the release's JSON.
   * @example
   * ```ts
   * (await step.runAsync(["noldova-com/example", request, "relock.json", "app/package-lock.json=lock:app"])).message;
   * // noldova-com/example: moved 2 pins and wrote the 4 files that changed into the result.
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that moves the repositories that pin a shared repository's
 * workflows: `pins <version> <commit>`. Run from a clone of the shared
 * repository after it tags `v<version>` at the commit, it reads the outside
 * actions the commit's `.github/workflows` pin, as
 * `uses: <action>@<commit> # v<version>`, keeping the highest version of each,
 * and checks out each repository the {@link IUpdateHost} lists. In each
 * one's tracked workflows, it moves each pin on a
 * workflow of the shared repository under the repository's own owner, such
 * as `uses: <owner>/<source>/.github/workflows/check.yml@<commit> # v1.2.0`,
 * to the commit and tag when the pin's version is older within the same major
 * version, or has none and its commit is in the tagged commit's history; a
 * pin a major version behind, or with no version and a commit the tag doesn't
 * hold, is left as it is and named, since it may need changes in its caller
 * or be newer than the tag. It moves each outside action older than the
 * shared repository's to the shared one's commit and tag, naming apart those
 * that move to a new major version, except in a repository with a tracked
 * `.github/dependabot.yml` or `.github/dependabot.yaml`, whose outside actions
 * Dependabot moves. Then it commits, pushes the branch `pipelines/pins-<source>`
 * and proposes it, with the moved and the left pins and the release's notes
 * in its description. When the branch exists, it replaces it only when the
 * branch is at a commit of its own, made by the same committer with its
 * title, and otherwise fails that repository, so nobody's commits are lost;
 * a commit of its own whose title names a newer tag is left as it is and
 * reported, so a rerun of an older release keeps the newer proposal.
 * A repository with nothing to move is left as it is.
 */
export declare class PinsStep implements IStep {
  /**
   * The step's name, `"pins"`.
   */
  public readonly name: string;

  /**
   * The values the step takes, `"<version> <commit>"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param git The reader of the shared repository's clone.
   * @param updateHost What lists, checks out, pushes to and proposes in the
   * repositories.
   * @param processRunner What runs git in each repository's clone.
   * @param temporaryRoot The folder the step makes its temporary folder in,
   * such as one the pipeline host empties after each job. Omitted or empty,
   * it is `os.tmpdir()`.
   * @param output Where each repository's line is written as soon as that
   * repository is done, as a success or a failure, so a run stopped partway
   * still shows the repositories it finished; the result's message then holds
   * only the summary. Omitted, the lines are in the result's message.
   * @example
   * ```ts
   * import { Git, type IUpdateHost, PinsStep, ProcessRunner } from "@noldova/tools.pipelines";
   *
   * declare const host: IUpdateHost;
   * const processRunner = new ProcessRunner();
   * const step = new PinsStep(new Git(processRunner, process.cwd()), host, processRunner);
   * step.name; // "pins"
   * ```
   */
  public constructor(git: Git, updateHost: IUpdateHost, processRunner: ProcessRunner, temporaryRoot?: string, output?: IStepOutput);

  /**
   * Moves the pins in every repository that has older ones.
   *
   * @param values The version, a release version such as `1.2.0`, and the
   * full id of the commit its tag names.
   * @returns A promise of the result, with a line for each repository, or,
   * given an output, only the summary: the proposal's address and how many
   * pins moved, that it pins nothing older, the pins left a major version
   * behind, or why it failed. It fails for any
   * number of values but two, a version that isn't one or is a nightly, a
   * commit that isn't a full id, what the host can't answer, and when any
   * repository fails, after trying every other; an error in one repository,
   * such as git failing, is that repository's line. It removes its temporary
   * folder whether it succeeds or fails, and rejects with
   * {@link ProcessException} if git cannot start or fails while it reads the
   * commit's workflows.
   * @example
   * ```ts
   * (await step.runAsync(["1.2.0", "225059f4c1e6a3b2d8f7e9a0b1c2d3e4f5a6b7c8"])).message;
   * // Looked for pins on .github's workflows older than v1.2.0 in 2 repositories:
   * // noldova-com/example: moved 3 pins in https://github.com/noldova-com/example/pull/7
   * // noldova-com/sample: pins nothing older than v1.2.0.
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that checks a folder's installed packages: `installed`. It
 * succeeds, writing nothing, only when the folder's `node_modules` holds what
 * its `package-lock.json` locks: every locked package but an optional one for
 * another platform, at its version, address and integrity, and no other.
 * The packages a `build.json` in the folder names are left out, since the
 * build installs them itself. A difference is no error but the answer the
 * check exists for, so the step writes it as progress and fails with an empty
 * message, and a host writes no error for it. A repository's npm script runs
 * `(pipelines installed || npm ci --ignore-scripts) && pipelines build`, so
 * it installs only when something changed.
 */
export declare class InstalledStep implements IStep {
  /**
   * The step's name, `"installed"`.
   */
  public readonly name: string;

  /**
   * The values the step takes: `"[<folder>]"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param workingDirectory The folder that a folder value is relative to,
   * and the one the step checks without one: the checkout's root.
   * @param output Where the step writes why the packages differ.
   * @example
   * ```ts
   * import { InstalledStep } from "@noldova/tools.pipelines";
   * import { GitHubStepOutput } from "@noldova/tools.pipelines.github";
   *
   * const step = new InstalledStep(process.cwd(), new GitHubStepOutput(process.stdout, process.stderr));
   * step.name; // "installed"
   * ```
   */
  public constructor(workingDirectory: string, output: IStepOutput);

  /**
   * Checks the installed packages.
   *
   * @param values Nothing, to check the working directory, or the path of
   * another folder with its own lock, from the working directory.
   * @returns A promise of the result: succeeded with an empty message;
   * failed with an empty message after writing, as progress, that the
   * folder's `node_modules` has no record of what npm installed, or the first
   * packages that differ, with the command that installs them; or failed with
   * a message for more than one value, an empty folder, an option, a folder
   * without `package-lock.json`, or a `build.json` that is not valid. It rejects with
   * `JsonException` from `@noldova/context.json` for a lock file that is not
   * valid JSON.
   * @example
   * ```ts
   * import { InstalledStep } from "@noldova/tools.pipelines";
   * import { GitHubStepOutput } from "@noldova/tools.pipelines.github";
   *
   * await new InstalledStep(process.cwd(), new GitHubStepOutput(process.stdout, process.stderr)).runAsync([".pipelines"]);
   * // writes "The installed packages differ from .pipelines/package-lock.json at node_modules/typescript; run npm ci --ignore-scripts --prefix .pipelines.
"
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that builds a checkout's packages:
 * `build [--version <version>] [<package>...]`, or `build --list-copies`. For each
 * package `build.json` names, in order, it writes the package's
 * `package.json` with the version for `__VERSION__` and the head commit as
 * `gitHead`, copies the `LICENSE`, the `README.md`, the
 * `src/api/index.d.ts` and the `THIRD-PARTY-NOTICES.txt` it has, runs its
 * `pre` script, compiles it or runs its `compile` script, runs its `post`
 * script, packs it into `_packages/` and installs every built archive, so
 * the next package builds against it. With `--list-copies`, it lists the
 * files it copies as the archive step reads them.
 */
export declare class BuildStep implements IStep {
  /**
   * The step's name, `"build"`.
   */
  public readonly name: string;

  /**
   * The values the step takes,
   * `"[--version <version>] [<package>...], or --list-copies"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param git What reads the head commit, in the checkout's root.
   * @param npm What packs and installs the built packages.
   * @param typeScript What compiles a package.
   * @param processRunner What runs a package's scripts.
   * @param output Where the step writes the package it builds.
   * @example
   * ```ts
   * import { BuildStep, Git, Npm, ProcessRunner, TypeScript, type IStepOutput } from "@noldova/tools.pipelines";
   *
   * declare const output: IStepOutput;
   * const processRunner = new ProcessRunner();
   * const step = new BuildStep(new Git(processRunner, process.cwd()), new Npm(processRunner, process.cwd()), new TypeScript(processRunner, process.cwd()), processRunner, output);
   * step.name; // "build"
   * ```
   */
  public constructor(git: Git, npm: Npm, typeScript: TypeScript, processRunner: ProcessRunner, output: IStepOutput);

  /**
   * Builds the packages, or lists the files the build copies.
   *
   * @param values `--version` and a version to build instead of
   * `version.json`'s, such as a nightly `0.0.5-nightly.20261102`, and the
   * folder names of the packages to build, all of them when none is named;
   * or `--list-copies` alone.
   * @returns A promise of the result: succeeded, such as
   * `Built 2 packages at version 0.0.5.`, or, with `--list-copies`, a line
   * `<source>\t<package>\t<file>` for each copy and `end of copies`; or
   * failed for an unknown option, a version that is not one, a package
   * named twice or that `build.json` doesn't name, a directory that is not
   * the checkout's root, or the first package that fails, with what the
   * compiler, script or npm wrote. It rejects with
   * {@link ProcessException} if a program cannot start, and with
   * `JsonException` from `@noldova/context.json` for a `build.json`,
   * `version.json` or package's `package.json` that is not valid JSON.
   * @example
   * ```ts
   * (await step.runAsync(["--version", "0.0.5-nightly.20261102"])).message; // "Built 2 packages at version 0.0.5-nightly.20261102."
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that tests a checkout's packages:
 * `test [--skip-test-details] [--skip-coverage-details] [<filter>...]`. It
 * compiles each package's `tests/tsconfig.json` into `_build/tests/<name>`,
 * runs them through the checkout's `@noldova/context.testing` with V8
 * coverage, under the hang limit `build.json`'s `testTimeoutMilliseconds`
 * sets, and requires complete coverage of the packages' source; a run with
 * filters skips the coverage gate. The run writes each test's time to
 * `_build/test-results.json`, and the step prints the 10 slowest, even with
 * `--skip-test-details`. The tests, their times and the coverage report each
 * run in a Node.js process of their own, so the checkout's packages never
 * load beside the step's. Run the build first: the tests use the installed
 * packages.
 */
export declare class TestStep implements IStep {
  /**
   * The step's name, `"test"`.
   */
  public readonly name: string;

  /**
   * The values the step takes,
   * `"[--skip-test-details] [--skip-coverage-details] [<filter>...]"`.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param typeScript What compiles the tests, in the checkout's root.
   * @param processRunner What runs the tests.
   * @param output Where the step writes its progress.
   * @example
   * ```ts
   * import { ProcessRunner, TestStep, TypeScript, type IStepOutput } from "@noldova/tools.pipelines";
   *
   * declare const output: IStepOutput;
   * const processRunner = new ProcessRunner();
   * const step = new TestStep(new TypeScript(processRunner, process.cwd()), processRunner, output);
   * step.name; // "test"
   * ```
   */
  public constructor(typeScript: TypeScript, processRunner: ProcessRunner, output: IStepOutput);

  /**
   * Tests the packages.
   *
   * @param values The options, `--skip-test-details` to hide the passing
   * tests' lines and `--skip-coverage-details` to hide the fully covered
   * files' rows, and the filters: a package, file, class,
   * `ClassName.methodName` substring or exact `category:name` identity.
   * @returns A promise of the result: succeeded, such as
   * `The tests passed, and coverage is complete.`, or failed for an unknown
   * option, a `build.json` that is not valid or sets no
   * `testTimeoutMilliseconds`, no package with tests, a compile that fails,
   * failed tests, test times that cannot be read, incomplete coverage, or a
   * coverage report that cannot run, such as without
   * `@noldova/context.testing` installed. It rejects with
   * {@link ProcessException} if a program cannot start.
   * @example
   * ```ts
   * (await step.runAsync(["--skip-test-details"])).message; // "The tests passed, and coverage is complete."
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * The step that checks a checkout's test times: `timing`, run after the
 * test step, which compiles the tests. It runs the compiled tests three
 * times without coverage, under `build.json`'s `testTimeoutMilliseconds`,
 * and through the checkout's `@noldova/context.testing` judges each test
 * file's time, the sum of its tests' durations: it fails a file whose median
 * over the runs exceeds 2 seconds plus a margin of 50%, unless the
 * checkout's README lists the file with a time of its own, after the line
 * `Test files slower than the timing check's budget:`, which the file's
 * median may exceed by the same margin. It names a listed file within the
 * budget as stale, failing nothing. Its pass condition is a time, so it
 * runs apart from the test step, on a test machine.
 */
export declare class TimingStep implements IStep {
  /**
   * The step's name, `"timing"`.
   */
  public readonly name: string;

  /**
   * The values the step takes: `""`, none.
   */
  public readonly usage: string;

  /**
   * Creates the step.
   *
   * @param workingDirectory The checkout's root.
   * @param processRunner What runs the tests and judges their times.
   * @param output Where the step writes its progress.
   * @example
   * ```ts
   * import { ProcessRunner, TimingStep, type IStepOutput } from "@noldova/tools.pipelines";
   *
   * declare const output: IStepOutput;
   * const step = new TimingStep(process.cwd(), new ProcessRunner(), output);
   * step.name; // "timing"
   * ```
   */
  public constructor(workingDirectory: string, processRunner: ProcessRunner, output: IStepOutput);

  /**
   * Runs the tests three times and judges their times.
   *
   * @param values None.
   * @returns A promise of the result: succeeded, `Every test file is within
   * its time.`, or failed for a value given, a `build.json` that is not
   * valid or sets no `testTimeoutMilliseconds`, no package with tests, tests
   * not compiled, a run that fails, a test file over its time, or test times
   * that cannot be read, such as without `@noldova/context.testing`
   * installed. It rejects with {@link ProcessException} if a program cannot
   * start.
   * @example
   * ```ts
   * (await step.runAsync([])).message; // "Every test file is within its time."
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}

/**
 * Checks added and replaced script lines for unnamed shapes and free functions.
 * Uses the TypeScript compiler installed in the repository under inspection.
 */
export declare class ShapesStep implements IStep {
  /** The command name, `shapes`. */
  public readonly name: string;
  /** The two commit arguments, `<base> <head>`. */
  public readonly usage: string;

  /**
   * Creates a check for the repository at its checked-out head.
   * @param git Git at the root of the checkout.
   */
  public constructor(git: Git);

  /**
   * Compares the two commits and checks the changed lines in the checkout.
   * For a pull request's merge commit, use its first parent as the base.
   * For a branch head, use its merge base with the target branch.
   * @param values The full commit IDs of the base and head in that order.
   * @returns A failed step for invalid inputs, a missing or unsupported compiler
   * or a finding, with the path, line and proposed change for each finding.
   * @example
   * ```ts
   * import { Git, ProcessRunner, ShapesStep } from "@noldova/tools.pipelines";
   * const git = new Git(new ProcessRunner(), process.cwd());
   * const [base] = process.argv.slice(2);
   * if (base)
   *   console.log((await new ShapesStep(git).runAsync([base, await git.readHeadAsync()])).message);
   * ```
   */
  public runAsync(values: readonly string[]): Promise<StepResult>;
}
