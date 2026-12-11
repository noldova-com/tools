/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { Assert, TestClass, TestData, TestMethod } from "@noldova/context.testing";
import { ArchiveStep, Git, Npm, ProcessResult, ProcessRunner, PublishStep, Tar } from "@noldova/tools.pipelines";

import { FakeNpm } from "./fake-npm.js";
import { GitRepositoryFixture } from "./git-repository.fixture.js";

@TestClass
export class PublishStepTests {
  private static readonly REGISTRY: string = "https://registry.example/";
  private static readonly NIGHTLY: string = "0.0.5-nightly.20261101";
  private static readonly COMMIT: string = "0000000000000000000000000000000000000000";
  private static readonly TRANSPARENCY_LOG_FAILED: ProcessResult =
    new ProcessResult(1, "", "npm error code TLOG_CREATE_ENTRY_ERROR\nnpm error error creating tlog entry - (500) unexpected result from transparency log\n");
  private static readonly PACKAGES: Readonly<Record<string, string>> = {
    "src/noldova.a/package.json": "{ \"name\": \"@noldova/a\", \"version\": \"__VERSION__\" }",
    "src/noldova.b/package.json": "{ \"name\": \"@noldova/b\", \"version\": \"__VERSION__\" }"
  };

  @TestMethod
  public namesItselfAndItsValues(): void {
    const step = new PublishStep(PublishStepTests.createArchiveStep("."), new Npm(new ProcessRunner(), "."));

    Assert.areEqual("publish", step.name);
    Assert.areEqual("<folder> <version> <commit> <scope> <registry> <access>", step.usage);
  }

  @TestData("")
  @TestData("archives 0.0.4 0000000000000000000000000000000000000000 @noldova https://registry.example/")
  @TestData("archives 0.0.4 0000000000000000000000000000000000000000 @noldova https://registry.example/ public more")
  @TestMethod
  public async failsForAnyNumberOfValuesButSixAsync(joinedValues: string): Promise<void> {
    const values = joinedValues.length === 0 ? [] : joinedValues.split(" ");

    const result = await PublishStepTests.createStep(".", new FakeNpm({})).runAsync(values);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual("The publish step takes <folder> <version> <commit> <scope> <registry> <access>.", result.message);
  }

  @TestData("http://registry.example/")
  @TestData("registry.example")
  @TestData("https://ci:token-value@registry.example/")
  @TestData("https://registry.example/?_authToken=token-value")
  @TestData("https://registry.example/#token-value")
  @TestData("registry.example/?_authToken=token-value")
  @TestData("ci:token-value@registry.example")
  @TestMethod
  public async failsWithoutShowingARegistryThatIsNotAnHttpsUrlWithoutCredentialsAQueryOrAFragmentAsync(registry: string): Promise<void> {
    const npm = new FakeNpm({});

    const result = await PublishStepTests.createStep(".", npm).runAsync(["archives", "0.0.4", PublishStepTests.COMMIT, "@noldova", registry, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual("The registry is not an https URL without credentials, a query or a fragment, such as https://registry.npmjs.org/.", result.message);
    Assert.areEqual(0, npm.calls.length);
  }

  @TestData("private")
  @TestData("Public")
  @TestMethod
  public async failsForAnAccessThatIsNotPublicOrRestrictedAsync(access: string): Promise<void> {
    const result = await PublishStepTests.createStep(".", new FakeNpm({})).runAsync(["archives", "0.0.4", PublishStepTests.COMMIT, "@noldova", PublishStepTests.REGISTRY, access]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual(`"${access}" is not an access: the access is public or restricted.`, result.message);
  }

  @TestMethod
  public async failsWithTheArchiveChecksFailureBeforeAskingTheRegistryAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = path.join(repository.directory, "missing");
    const npm = new FakeNpm({});

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual(`There is no folder ${folder}.`, result.message);
    Assert.areEqual(0, npm.calls.length);
  }

  @TestMethod
  public async publishesEachNewVersionAndWaitsUntilTheRegistryServesItAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({
      "@noldova/a@0.0.4 dist.integrity": [FakeNpm.NOT_FOUND, FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-a-0.0.4.tgz"))],
      "@noldova/b@0.0.4 dist.integrity": [FakeNpm.found(""), FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-b-0.0.4.tgz"))],
      "@noldova/b dist-tags.latest": [FakeNpm.found("0.0.3\n")]
    });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isTrue(result.isSuccessful, result.message);
    Assert.areEqual("@noldova/a@0.0.4 published.\n@noldova/b@0.0.4 published.", result.message);
    Assert.areEqual(
      [
        "view @noldova/a@0.0.4 dist.integrity https://registry.example/",
        "view @noldova/a dist-tags.latest https://registry.example/",
        "view @noldova/b@0.0.4 dist.integrity https://registry.example/",
        "view @noldova/b dist-tags.latest https://registry.example/",
        "publish noldova-a-0.0.4.tgz latest public https://registry.example/",
        "publish noldova-b-0.0.4.tgz latest public https://registry.example/",
        "view @noldova/a@0.0.4 dist.integrity https://registry.example/",
        "view @noldova/b@0.0.4 dist.integrity https://registry.example/"
      ].join("\n"),
      npm.calls.join("\n"));
  }

  @TestMethod
  public async skipsAVersionThatIsPublishedFromThisArchiveAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({
      "@noldova/a@0.0.4 dist.integrity": [FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-a-0.0.4.tgz"))],
      "@noldova/b@0.0.4 dist.integrity": [FakeNpm.NOT_FOUND, FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-b-0.0.4.tgz"))],
      "@noldova/b dist-tags.latest": [new ProcessResult(1, "npm error code E404", "")]
    });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "restricted"]);

    Assert.isTrue(result.isSuccessful, result.message);
    Assert.areEqual("@noldova/a@0.0.4 is already published from this archive.\n@noldova/b@0.0.4 published.", result.message);
    Assert.areEqual("publish noldova-b-0.0.4.tgz latest restricted https://registry.example/", npm.calls.filter(t => t.startsWith("publish ")).join("\n"));
  }

  @TestData("0.0.4", "@noldova/b@0.0.4 is not newer than 0.0.4, the package's latest version.")
  @TestData("0.1.0", "@noldova/b@0.0.4 is not newer than 0.1.0, the package's latest version.")
  @TestData("next", "@noldova/b's latest version, next, is not a version.")
  @TestMethod
  public async failsBeforePublishingForEveryVersionTheRegistryRefusesAsync(latest: string, expected: string): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({
      "@noldova/a@0.0.4 dist.integrity": [FakeNpm.found("sha512-another")],
      "@noldova/b dist-tags.latest": [FakeNpm.found(latest)]
    });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual(`@noldova/a@0.0.4 is already published from another archive.\n${expected}`, result.message);
    Assert.areEqual(0, npm.calls.filter(t => t.startsWith("publish ")).length);
  }

  @TestMethod
  public async publishesANightlyVersionWithTheNightlyTagAfterTheNightlyItFollowsAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository, PublishStepTests.NIGHTLY);
    const npm = new FakeNpm({
      "@noldova/a@0.0.5-nightly.20261101 dist.integrity": [FakeNpm.NOT_FOUND, FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-a-0.0.5-nightly.20261101.tgz"))],
      "@noldova/b@0.0.5-nightly.20261101 dist.integrity": [FakeNpm.NOT_FOUND, FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-b-0.0.5-nightly.20261101.tgz"))],
      "@noldova/a dist-tags.latest": [FakeNpm.found("0.0.4\n")],
      "@noldova/a dist-tags.nightly": [FakeNpm.found("0.0.5-nightly.20261031\n")]
    });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, PublishStepTests.NIGHTLY, commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isTrue(result.isSuccessful, result.message);
    Assert.areEqual(
      [
        "view @noldova/a dist-tags.latest https://registry.example/",
        "view @noldova/a dist-tags.nightly https://registry.example/",
        "view @noldova/b dist-tags.latest https://registry.example/",
        "view @noldova/b dist-tags.nightly https://registry.example/",
        "publish noldova-a-0.0.5-nightly.20261101.tgz nightly public https://registry.example/",
        "publish noldova-b-0.0.5-nightly.20261101.tgz nightly public https://registry.example/"
      ].join("\n"),
      npm.calls.filter(t => t.includes(" dist-tags.") || t.startsWith("publish ")).join("\n"));
  }

  @TestData("latest", "0.0.5")
  @TestData("latest", "0.1.0")
  @TestData("nightly", "0.0.5-nightly.20261101")
  @TestData("nightly", "0.0.6-nightly.20261031")
  @TestMethod
  public async failsBeforePublishingANightlyVersionThatIsNotNewerThanLatestAndNightlyAsync(tag: string, tagged: string): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository, PublishStepTests.NIGHTLY);
    const npm = new FakeNpm({ [`@noldova/b dist-tags.${tag}`]: [FakeNpm.found(tagged)] });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, PublishStepTests.NIGHTLY, commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual(`@noldova/b@0.0.5-nightly.20261101 is not newer than ${tagged}, the package's ${tag} version.`, result.message);
    Assert.areEqual(0, npm.calls.filter(t => t.startsWith("publish ")).length);
  }

  @TestMethod
  public async failsWithNpmsMessageWithoutCredentialsWhenTheRegistryCannotBeReadAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const failure = new ProcessResult(1, "", "npm error code ECONNREFUSED\nnpm error request to https://ci:token-value@registry.example/@noldova%2fa?_authToken=token-value#token-value failed\n");
    const npm = new FakeNpm({ "@noldova/a@0.0.4 dist.integrity": [failure], "@noldova/b dist-tags.latest": [new ProcessResult(1, "", "")] });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual(
      [
        "@noldova/a@0.0.4: npm view exited with code 1: npm error code ECONNREFUSED; npm error request to https://registry.example/@noldova%2fa failed",
        "@noldova/b: npm view exited with code 1."
      ].join("\n"),
      result.message);
    Assert.isFalse(result.message.includes("token-value"));
  }

  @TestMethod
  public async stopsAtAFailedPublishAndStillWaitsForTheVersionsBeforeItAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm(
      { "@noldova/a@0.0.4 dist.integrity": [FakeNpm.NOT_FOUND, FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-a-0.0.4.tgz"))] },
      { "noldova-b-0.0.4.tgz": new ProcessResult(1, "", "npm error code E403\nnpm error 403 Forbidden - PUT https://registry.example/@noldova%2fb\n") });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual(
      "@noldova/a@0.0.4 published.\n@noldova/b@0.0.4: npm publish exited with code 1: npm error code E403; npm error 403 Forbidden - PUT https://registry.example/@noldova%2fb",
      result.message);
  }

  @TestMethod
  public async publishesAgainWhenSigstoresTransparencyLogFailsAndGoesOnOnceItTakesTheEntryAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm(
      {
        "@noldova/a@0.0.4 dist.integrity": [FakeNpm.NOT_FOUND, FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-a-0.0.4.tgz"))],
        "@noldova/b@0.0.4 dist.integrity": [FakeNpm.NOT_FOUND, FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-b-0.0.4.tgz"))]
      },
      { "noldova-a-0.0.4.tgz": [PublishStepTests.TRANSPARENCY_LOG_FAILED, PublishStepTests.TRANSPARENCY_LOG_FAILED, new ProcessResult(0, "", "")] });

    const values = [folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"];

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync(values);

    Assert.isTrue(result.isSuccessful, result.message);
    Assert.areEqual("@noldova/a@0.0.4 published.\n@noldova/b@0.0.4 published.", result.message);
    Assert.areEqual(
      ["a", "a", "a", "b"].map(t => `publish noldova-${t}-0.0.4.tgz latest public https://registry.example/`).join("\n"),
      npm.calls.filter(t => t.startsWith("publish ")).join("\n"));
  }

  @TestMethod
  public async stopsAtAPublishWhoseTransparencyLogEntryFailsEveryAttemptAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({}, { "noldova-a-0.0.4.tgz": PublishStepTests.TRANSPARENCY_LOG_FAILED });

    const values = [folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"];

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync(values);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual(
      "@noldova/a@0.0.4: npm publish exited with code 1: npm error code TLOG_CREATE_ENTRY_ERROR; " +
      "npm error error creating tlog entry - (500) unexpected result from transparency log",
      result.message);
    Assert.areEqual(4, npm.calls.filter(t => t.startsWith("publish ")).length);
  }

  @TestMethod
  public async publishesNothingAfterAFailedPublishAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({}, { "noldova-a-0.0.4.tgz": new ProcessResult(1, "", "npm error code E403\n") });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual("@noldova/a@0.0.4: npm publish exited with code 1: npm error code E403", result.message);
    Assert.areEqual("publish noldova-a-0.0.4.tgz latest public https://registry.example/", npm.calls.filter(t => t.startsWith("publish ")).join("\n"));
  }

  @TestMethod
  public async publishesNoDependentOfAPackageWhosePublishFailedAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit({
      ...PublishStepTests.PACKAGES,
      "src/noldova.a/package.json": "{ \"name\": \"@noldova/a\", \"version\": \"__VERSION__\", \"dependencies\": { \"@noldova/b\": \"__VERSION__\" } }"
    });
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({}, { "noldova-b-0.0.4.tgz": new ProcessResult(1, "", "npm error code ECONNRESET\n") });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual("@noldova/b@0.0.4: npm publish exited with code 1: npm error code ECONNRESET", result.message);
    Assert.areEqual("publish noldova-b-0.0.4.tgz latest public https://registry.example/", npm.calls.filter(t => t.startsWith("publish ")).join("\n"));
  }

  @TestMethod
  public async leavesNpmsFileListingOutOfAFailedPublishSoItsErrorShowsAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const files = Array.from({ length: 200 }, (_, index) => `npm notice 1.2kB src/services/step-${index}.js\n`).join("");
    const details = "npm notice Tarball Details\nnpm notice name: @noldova/a\nnpm notice version: 0.0.4\nnpm notice filename: noldova-a-0.0.4.tgz\nnpm notice package size: 98.1 kB\n" +
      "npm notice unpacked size: 240.3 kB\nnpm notice shasum: 0123456789abcdef0123456789abcdef01234567\nnpm notice integrity: sha512-0123456789abc[...]defABC==\nnpm notice total files: 200\nnpm notice\n";
    const npm = new FakeNpm({}, {
      "noldova-a-0.0.4.tgz": new ProcessResult(1, "", `npm notice\nnpm notice package: @noldova/a@0.0.4\nnpm notice Tarball Contents\n${files}${details}` +
        "npm notice Publishing to https://registry.example/ with tag latest and public access\nnpm notice Access token expired or revoked.\nnpm error code E404\nnpm error 404 Not Found - PUT https://registry.example/@noldova%2fa\n")
    });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isTrue(files.length > 4096);
    Assert.isFalse(result.isSuccessful);
    Assert.areEqual(
      "@noldova/a@0.0.4: npm publish exited with code 1: npm notice package: @noldova/a@0.0.4; npm notice Publishing to https://registry.example/ with tag latest and public access; " +
      "npm notice Access token expired or revoked.; npm error code E404; npm error 404 Not Found - PUT https://registry.example/@noldova%2fa",
      result.message);
  }

  @TestMethod
  public async keepsNpmsErrorAfterAListingThatEndsEarlyAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({}, { "noldova-a-0.0.4.tgz": new ProcessResult(1, "", "npm notice Tarball Contents\nnpm notice 1.1kB LICENSE\nnpm error code E403\n") });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual("@noldova/a@0.0.4: npm publish exited with code 1: npm error code E403", result.message);
  }

  @TestMethod
  public async endsAFailedPublishWithOnlyItsListingAtItsExitCodeAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({}, { "noldova-a-0.0.4.tgz": new ProcessResult(1, "", "npm notice\nnpm notice Tarball Contents\nnpm notice 1.1kB LICENSE\n") });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual("@noldova/a@0.0.4: npm publish exited with code 1.", result.message);
  }

  @TestMethod
  public async removesTheCredentialsQueryAndFragmentOfAUrlInAFailedPublishAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({}, {
      "noldova-a-0.0.4.tgz": new ProcessResult(1, "", "npm error code E401\nnpm error 401 Unauthorized - PUT https://ci:token-value@registry.example/@noldova%2fa?_authToken=token-value#token-value\n")
    });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual("@noldova/a@0.0.4: npm publish exited with code 1: npm error code E401; npm error 401 Unauthorized - PUT https://registry.example/@noldova%2fa", result.message);
  }

  @TestMethod
  public async keepsAskingUntilTheRegistryServesTheVersionAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({
      "@noldova/a@0.0.4 dist.integrity": [
        FakeNpm.NOT_FOUND,
        FakeNpm.NOT_FOUND,
        new ProcessResult(1, "", "npm error code ETIMEDOUT\n"),
        FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-a-0.0.4.tgz"))
      ],
      "@noldova/b@0.0.4 dist.integrity": [FakeNpm.NOT_FOUND, FakeNpm.found(PublishStepTests.integrityOf(folder, "noldova-b-0.0.4.tgz"))]
    });

    const result = await PublishStepTests.createStep(repository.directory, npm, 60_000).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isTrue(result.isSuccessful, result.message);
    Assert.areEqual(4, npm.calls.filter(t => t.startsWith("view @noldova/a@0.0.4 ")).length);
  }

  @TestMethod
  public async failsForAVersionTheRegistryDoesNotServeInTimeAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit(PublishStepTests.PACKAGES);
    const folder = PublishStepTests.packArchives(repository);
    const npm = new FakeNpm({ "@noldova/b@0.0.4 dist.integrity": [FakeNpm.NOT_FOUND, FakeNpm.found("sha512-another")] });

    const result = await PublishStepTests.createStep(repository.directory, npm).runAsync([folder, "0.0.4", commit, "@noldova", PublishStepTests.REGISTRY, "public"]);

    Assert.isFalse(result.isSuccessful);
    Assert.areEqual(
      "@noldova/a@0.0.4 was published, but the registry did not serve it within 0 seconds.\n@noldova/b@0.0.4 is already published from another archive.",
      result.message);
  }

  private static createStep(directory: string, npm: Npm, waitMilliseconds: number = 0): PublishStep {
    return new PublishStep(PublishStepTests.createArchiveStep(directory), npm, waitMilliseconds, 1, 1);
  }

  private static createArchiveStep(directory: string): ArchiveStep {
    const processRunner = new ProcessRunner();

    return new ArchiveStep(new Git(processRunner, directory), new Tar(processRunner), new Npm(processRunner, directory));
  }

  private static packArchives(repository: GitRepositoryFixture, version: string = "0.0.4"): string {
    for (const name of ["a", "b"])
      repository.pack(`archives/noldova-${name}-${version}.tgz`, { "package/package.json": `{ "name": "@noldova/${name}", "version": "${version}", "gitHead": "${repository.readHead()}", "license": "MIT" }`, "package/LICENSE": "MIT License" });

    return path.join(repository.directory, "archives");
  }

  private static integrityOf(folder: string, archiveName: string): string {
    return `sha512-${crypto.createHash("sha512").update(fs.readFileSync(path.join(folder, archiveName))).digest("base64")}\n`;
  }
}
