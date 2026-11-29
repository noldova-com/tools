/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from "node:path";

import { Assert, TestClass, TestData, TestMethod } from "@noldova/context.testing";
import { BuildException, Npm, ProcessException, ProcessResult, ProcessRunner } from "@noldova/tools.pipelines";

class RecordingProcessRunner extends ProcessRunner {
  public readonly calls: string[] = [];
  public readonly environments: (Readonly<Record<string, string | undefined>> | undefined)[] = [];
  public readonly timeouts: (number | undefined)[] = [];
  private readonly result: ProcessResult;

  public constructor(result: ProcessResult) {
    super();

    this.result = result;
  }

  public override async runAsync(program: string, values: readonly string[], workingDirectory: string, environment?: Readonly<Record<string, string | undefined>>, timeoutMilliseconds?: number): Promise<ProcessResult> {
    this.calls.push(`${workingDirectory}: ${program} ${values.join(" ")}`);
    this.environments.push(environment);
    this.timeouts.push(timeoutMilliseconds);

    return this.result;
  }
}

@TestClass
export class NpmTests {
  @TestMethod
  public async viewsAFieldOnTheRegistryWithoutItsCacheAsync(): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "sha512-abc\n", ""));

    const result = await new Npm(processRunner, "release").viewAsync("@noldova/a@0.0.4", "dist.integrity", "https://registry.example/");

    Assert.areEqual("sha512-abc\n", result.output);
    Assert.areEqual("release: npm view @noldova/a@0.0.4 dist.integrity --prefer-online --registry https://registry.example/", processRunner.calls.join("\n"));
  }

  @TestData("linux", null, "release: npm view @noldova/a@0.0.4 --json --prefer-online")
  @TestData("linux", "https://registry.example/", "release: npm view @noldova/a@0.0.4 --json --prefer-online --registry https://registry.example/")
  @TestData("win32", "https://registry.example/", "release: cmd.exe /d /s /c npm.cmd view @noldova/a@0.0.4 --json --prefer-online --registry https://registry.example/")
  @TestMethod
  public async viewsAPublishedManifestAsJsonWithoutTheCacheFromItsRegistryOrTheConfiguredOneAsync(platform: string, registry: string | null, expected: string): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "{}\n", ""));

    const result = await new Npm(processRunner, "release", platform).viewManifestAsync("@noldova/a@0.0.4", registry);

    Assert.areEqual("{}\n", result.output);
    Assert.areEqual(expected, processRunner.calls.join("\n"));
  }

  @TestData("linux", null, "release: npm cache add @noldova/a@0.0.4 --prefer-online --loglevel error")
  @TestData("linux", "https://registry.example/", "release: npm cache add @noldova/a@0.0.4 --prefer-online --loglevel error --registry https://registry.example/")
  @TestData("win32", "https://registry.example/", "release: cmd.exe /d /s /c npm.cmd cache add @noldova/a@0.0.4 --prefer-online --loglevel error --registry https://registry.example/")
  @TestMethod
  public async fetchesAnArchiveIntoTheCacheFromItsRegistryOrTheConfiguredOneAsync(platform: string, registry: string | null, expected: string): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(1, "", "npm error code E404\n"));

    const result = await new Npm(processRunner, "release", platform).fetchArchiveAsync("@noldova/a@0.0.4", registry);

    Assert.areEqual("npm error code E404\n", result.errorOutput);
    Assert.areEqual(expected, processRunner.calls.join("\n"));
  }

  @TestData("linux", "dependent: npm view @noldova/a@0.0.4 peerDependencies --json --prefer-online")
  @TestData("win32", "dependent: cmd.exe /d /s /c npm.cmd view @noldova/a@0.0.4 peerDependencies --json --prefer-online")
  @TestMethod
  public async viewsAFieldAsJsonInTheDirectoryGivenWithoutTheHiddenVariablesAsync(platform: string, expected: string): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "{}\n", ""));

    const result = await new Npm(processRunner, "release", platform).viewInAsync("dependent", "@noldova/a@0.0.4", "peerDependencies", ["GITHUB_TOKEN"]);

    Assert.areEqual("{}\n", result.output);
    Assert.areEqual(expected, processRunner.calls.join("\n"));
    Assert.areEqual("{}", JSON.stringify(processRunner.environments[0]));
    Assert.areEqual("GITHUB_TOKEN", Object.keys(processRunner.environments[0] ?? {}).join(","));
  }

  @TestMethod
  public async viewsAFieldInTheDirectoryWithEveryVariableWhenNoneIsHiddenAsync(): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "", ""));

    await new Npm(processRunner, "release", "linux").viewInAsync("dependent", "@noldova/a", "versions");

    Assert.areEqual("{}", JSON.stringify(processRunner.environments[0]));
    Assert.areEqual(0, Object.keys(processRunner.environments[0] ?? {}).length);
  }

  @TestMethod
  public async publishesAnArchiveByItsFullPathWithTheTagAndAccessToTheRegistryAsync(): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(1, "", "npm error code E403"));

    const result = await new Npm(processRunner, "release").publishAsync("archives/noldova-a-0.0.4.tgz", "latest", "public", "https://registry.example/");

    Assert.areEqual(1, result.exitCode);
    Assert.areEqual(
      `release: npm publish ${path.resolve("archives/noldova-a-0.0.4.tgz")} --tag latest --access public --registry https://registry.example/`,
      processRunner.calls.join("\n"));
  }

  @TestData("linux", "release: npm --version")
  @TestData("darwin", "release: npm --version")
  @TestData("win32", "release: cmd.exe /d /s /c npm.cmd --version")
  @TestMethod
  public async readsItsVersionAsTheirPlatformRunsItAsync(platform: string, expected: string): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "11.19.0\n", ""));

    const version = await new Npm(processRunner, "release", platform).readVersionAsync();

    Assert.areEqual("11.19.0", version);
    Assert.areEqual(expected, processRunner.calls.join("\n"));
  }

  @TestData("linux", "second: npm run build")
  @TestData("win32", "second: cmd.exe /d /s /c npm.cmd run build")
  @TestMethod
  public async buildsInTheDirectoryGivenAsTheirPlatformRunsItAsync(platform: string, expected: string): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "", ""));

    const result = await new Npm(processRunner, "release", platform).buildAsync("second");

    Assert.isTrue(result.isSuccessful);
    Assert.areEqual(expected, processRunner.calls.join("\n"));
  }

  @TestData("linux", "release: npm run build --silent -- --list-copies")
  @TestData("win32", "release: cmd.exe /d /s /c npm.cmd run build --silent -- --list-copies")
  @TestMethod
  public async listsTheBuildsCopiesInItsDirectoryAsTheirPlatformRunsItAsync(platform: string, expected: string): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "LICENSE\t@noldova/a\tLICENSE\n", ""));
    const npm = new Npm(processRunner, "release", platform);

    const result = await npm.listCopiesAsync();

    Assert.areEqual("LICENSE\t@noldova/a\tLICENSE\n", result.output);
    Assert.areEqual(expected, processRunner.calls.join("\n"));
    Assert.areEqual("release", npm.workingDirectory);
  }

  @TestData("linux", "locked: npm install --package-lock-only --ignore-scripts --no-audit --no-fund")
  @TestData("win32", "locked: cmd.exe /d /s /c npm.cmd install --package-lock-only --ignore-scripts --no-audit --no-fund")
  @TestMethod
  public async refreshesTheLockFileInTheDirectoryGivenAsTheirPlatformRunsItAsync(platform: string, expected: string): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(1, "", "npm error"));

    const result = await new Npm(processRunner, "release", platform).lockAsync("locked");

    Assert.areEqual(1, result.exitCode);
    Assert.areEqual(expected, processRunner.calls.join("\n"));
    Assert.areEqual("{}", JSON.stringify(processRunner.environments[0]));
    Assert.areEqual(300000, processRunner.timeouts[0]);
  }

  @TestData("linux")
  @TestData("win32")
  @TestMethod
  public async keepsTheHiddenVariablesFromTheLockRefreshAsync(platform: string): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "", ""));

    await new Npm(processRunner, "release", platform).lockAsync("locked", ["GITHUB_TOKEN", "OTHER_TOKEN"]);

    Assert.areEqual("GITHUB_TOKEN,OTHER_TOKEN", Object.keys(processRunner.environments[0] ?? {}).join(","));
    Assert.isTrue(Object.values(processRunner.environments[0] ?? {}).every(t => Object.isUndefined(t)));
  }

  @TestData("linux", "checkout: npm run lock:app")
  @TestData("win32", "checkout: cmd.exe /d /s /c npm.cmd run lock:app")
  @TestMethod
  public async runsAScriptInTheDirectoryGivenAsTheirPlatformRunsItAsync(platform: string, expected: string): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(1, "", "npm error"));

    const result = await new Npm(processRunner, "release", platform).runScriptAsync("checkout", "lock:app", ["GITHUB_TOKEN"]);

    Assert.areEqual(1, result.exitCode);
    Assert.areEqual(expected, processRunner.calls.join("\n"));
    Assert.areEqual("GITHUB_TOKEN", Object.keys(processRunner.environments[0] ?? {}).join(","));
    Assert.isTrue(Object.values(processRunner.environments[0] ?? {}).every(t => Object.isUndefined(t)));
    Assert.areEqual(300000, processRunner.timeouts[0]);
  }

  @TestMethod
  public async runsAScriptWithEveryVariableWhenNoneIsHiddenAsync(): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "", ""));

    await new Npm(processRunner, "release", "linux").runScriptAsync("checkout", "lock:app");

    Assert.areEqual("{}", JSON.stringify(processRunner.environments[0]));
  }

  @TestMethod
  public async rejectsWhenReadingItsVersionFailsAsync(): Promise<void> {
    const npm = new Npm(new RecordingProcessRunner(new ProcessResult(1, "", "npm error broken\n")), "release");

    const exception = await Assert.throwsAsync(() => npm.readVersionAsync(), ProcessException);

    Assert.areEqual("npm", exception.program);
    Assert.areEqual("\"npm --version\" failed with exit code 1: npm error broken", exception.message);
  }

  @TestMethod
  public async rejectsWhenNpmCannotStartAsync(): Promise<void> {
    const npm = new Npm(new ProcessRunner(), "tools-pipelines-missing-directory");

    const exception = await Assert.throwsAsync(() => npm.viewAsync("@noldova/a", "dist-tags.latest", "https://registry.example/"), ProcessException);

    Assert.areEqual("npm", exception.program);
  }

  @TestMethod
  public async packsAndInstallsThroughNpmsCommandLineAsync(): Promise<void> {
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "", ""));
    const npm = new Npm(processRunner, "checkout", "linux", { npm_execpath: "npm-cli.js" });

    await npm.packAsync("_build/packages/noldova.a", "_packages");
    await npm.installArchivesAsync(["./_packages/noldova-a-0.0.4.tgz", "./_packages/noldova-b-0.0.4.tgz"]);

    Assert.areEqual([
      `_build/packages/noldova.a: ${process.execPath} npm-cli.js pack --silent --pack-destination _packages`,
      `checkout: ${process.execPath} npm-cli.js install --ignore-scripts --no-audit --no-fund ./_packages/noldova-a-0.0.4.tgz ./_packages/noldova-b-0.0.4.tgz`
    ].join("|"), processRunner.calls.join("|"));
  }

  @TestData("")
  @TestData("unset")
  @TestMethod
  public async failsToPackOutsideAnNpmScriptAsync(commandLinePath: string): Promise<void> {
    const environment = commandLinePath === "unset" ? {} : { npm_execpath: commandLinePath };
    const processRunner = new RecordingProcessRunner(new ProcessResult(0, "", ""));

    const exception = await Assert.throwsAsync(() => new Npm(processRunner, "checkout", "linux", environment).packAsync("a", "b"), BuildException);

    Assert.areEqual("npm_execpath is not set; run the step through an npm script, such as npm run build.", exception.message);
    Assert.areEqual(0, processRunner.calls.length);
  }
}
