/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { Assert, TestClass, TestMethod } from "@noldova/context.testing";
import { Git, ProcessRunner, ShapesStep } from "@noldova/tools.pipelines";

import { GitRepositoryFixture } from "./git-repository.fixture.js";

@TestClass
export class ShapesStepTests {
  @TestMethod
  public async requiresTwoAvailableCommitsAndTheCheckedOutHeadAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const step = ShapesStepTests.step(repository);
    const first = repository.commit({ "a.ts": "export {};" });
    const last = repository.commit({ "b.ts": "export {};" });
    const missing = "0".repeat(40);
    for (const values of [[], [first], [first, last, last]])
      Assert.areEqual("The shapes step takes <base> <head>.", (await step.runAsync(values)).message);
    Assert.isFalse((await step.runAsync(["--stat", last])).isSuccessful);
    Assert.areEqual(`Commit ${missing} is not in this repository.`, (await step.runAsync([missing, last])).message);
    Assert.areEqual(`The checkout is at commit ${last}, not at ${first}.`, (await step.runAsync([first, first])).message);
  }

  @TestMethod
  public async rejectsAMissingOrUnsupportedCompilerEvenOnAnEmptyDiffAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const head = repository.commit({ "README.md": "hello" });
    const step = ShapesStepTests.step(repository);
    const missing = await step.runAsync([head, head]);
    Assert.isFalse(missing.isSuccessful);
    Assert.isTrue(missing.message.includes("typescript is not installed"));
    repository.write({ "node_modules/typescript/package.json": '{"version":"7.0.2"}' });
    const unsupported = await step.runAsync([head, head]);
    Assert.isFalse(unsupported.isSuccessful);
    Assert.isTrue(unsupported.message.includes("supports TypeScript 6.0.3. This checkout uses 7.0.2"));
  }

  @TestMethod
  public async namesTheChangedLineAndRemedyForEachShapeWithoutReportingOldCodeAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const old = "function old(): void {}\n";
    const base = repository.commit({ "tests/runs.ts": old, "src/view.ts": "export interface IView { active(): boolean }" });
    const head = repository.commit({
      "tests/runs.ts": old + [
        "const runs: (readonly [number, number | null, string | null, string])[] = [];",
        "class Files { folders(): { readonly data: string; readonly work: string } { throw Error(); } }",
        "function addressOf(id: number): string { return String(id); }",
        "const create = () => new Files();",
        "const read = function () { return 1; };",
        "const readValue: { value: number } = { value: 1 };"
      ].join("\n"),
      "src/views.ts": [
        "import type { IView } from './view.js';",
        "const view: IView = { active: () => true };",
        "class Factory {",
        "  create(): IView | null { return Math.random() ? { active: () => false } : null; }",
        "  read(): Promise<IView> { return Promise.resolve({ active: () => true }); }",
        "}"
      ].join("\n"),
      "scripts/join.ts": [
        "class Join { run(rows: number[]) {",
        "  const held = rows.map(row => { const taken = row + 1; return { row, taken }; });",
        "  for (const key of held.flatMap(t => [t.row])) console.log(key);",
        "  const joined = held.map(({ row, taken }) => { const file = row; return { file, taken }; });",
        "  for (const { file } of joined) console.log(file);",
        "} }"
      ].join("\n")
    });
    ShapesStepTests.install(repository);
    const result = await ShapesStepTests.step(repository).runAsync([base, head]);
    Assert.isFalse(result.isSuccessful);
    const lines = result.message.split("\n");
    Assert.areEqual(11, lines.length, result.message);
    for (const prefix of ["tests/runs.ts:2: Replace this tuple", "tests/runs.ts:3: Replace this anonymous", "tests/runs.ts:4: Move", "tests/runs.ts:5: Move",
      "tests/runs.ts:6: Move", "tests/runs.ts:7: Replace", "src/views.ts:2: Use", "src/views.ts:4: Use", "src/views.ts:5: Use", "scripts/join.ts:2: Return", "scripts/join.ts:4: Return"])
      Assert.isTrue(lines.some(t => t.startsWith(prefix)), result.message);
  }

  @TestMethod
  public async checksSiblingPackageDeclarationsAndLeavesExternalOptionsAloneAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const base = repository.commit({
      "src/noldova.storage/src/api/index.d.ts": "export interface IItem { readonly size: number }"
    });
    const head = repository.commit({ "tests/status.ts": [
      "import type { IItem } from '@noldova/storage';",
      "import type { Options } from 'outside';",
      "const options: Options = { once: true };",
      "class Store { read(): Promise<IItem> { return Promise.resolve({ size: 1 }); } }"
    ].join("\n") });
    ShapesStepTests.install(repository);
    repository.write({ "node_modules/outside/index.d.ts": "export interface Options { once: boolean }" });
    const result = await ShapesStepTests.step(repository).runAsync([base, head]);
    Assert.isFalse(result.isSuccessful);
    Assert.areEqual("tests/status.ts:4: Use an instance of a named class implementing this interface.", result.message);
  }

  @TestMethod
  public async reportsMissingChangedFilesAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const base = repository.commit({ "README.md": "test" });
    const head = repository.commit({ "gone.ts": "export {};" });
    ShapesStepTests.install(repository);
    fs.renameSync(path.join(repository.directory, "gone.ts"), path.join(repository.directory, "elsewhere.ts"));
    const result = await ShapesStepTests.step(repository).runAsync([base, head]);
    Assert.isFalse(result.isSuccessful);
    Assert.isTrue(result.message.startsWith("gone.ts:1: TypeScript could not read"));
  }

  @TestMethod
  public async allowsJsonParseAtTheWireBoundaryAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const base = repository.commit({ "README.md": "test" });
    const head = repository.commit({ "body.ts": [
      "const body: { readonly resource_url: string } | null = Math.random() ? JSON.parse('{}') : null;",
      "const parsed: { id: number } = JSON.parse('{}');"
    ].join("\n") });
    ShapesStepTests.install(repository);
    const result = await ShapesStepTests.step(repository).runAsync([base, head]);
    Assert.isTrue(result.isSuccessful, result.message);
  }

  @TestMethod
  public async leavesWireValuesOutsideOptionsNestedHelpersAndUncertainReturnsToReviewAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const base = repository.commit({ "README.md": "test" });
    const head = repository.commit({ "tests/options.ts": [
      "interface ISubscriptionJson { readonly id: string; readonly resource_url: string }",
      "const reply: ISubscriptionJson = { id: '1', resource_url: 'path' };",
      "const records: ISubscriptionJson[] = [{ ...reply, id: '2' }];",
      "document.addEventListener('click', () => {}, { once: true });",
      "class Test { run(rows: string[]) {",
      "  function nested() { return { value: 1 }; }",
      "  const helper = () => ({ cacheDir: 'cache' });",
      "  const expected = rows.map(row => ({ call: row }));",
      "  rows.forEach(row => { return { row }; });",
      "  rows.map(row => { return { row }; });",
      "  const messages = rows.map(row => { return { row }; });",
      "  const sent = rows.map(row => { return { row }; });",
      "  const forward = rows.map(row => { return { row }; });",
      "  const wire = rows.map(row => { return { row }; });",
      "  for (const record of forward) JSON.stringify(record);",
      "  wire.map(item => JSON.stringify(item));",
      "  const other = rows.map(row => { return { row }; });",
      "  other.map(JSON.stringify);",
      "  const bind = other.map;",
      "  const ignore = rows.map(row => { return { row }; });",
      "  ignore.map(() => 1);",
      "  const keyed = rows.map(row => { return { row }; });",
      "  keyed.map(({row}) => row);",
      "  return JSON.stringify([nested(), helper(), expected, sent, { keyed }]);",
      "} }"
    ].join("\n") });
    ShapesStepTests.install(repository);
    const result = await ShapesStepTests.step(repository).runAsync([base, head]);
    Assert.isTrue(result.isSuccessful, result.message);
  }

  private static install(repository: GitRepositoryFixture): void {
    const modules = path.join(repository.directory, "node_modules");
    fs.mkdirSync(modules);
    const compiler = path.dirname(createRequire(import.meta.url).resolve("typescript6/package.json"));
    fs.symlinkSync(compiler, path.join(modules, "typescript"), "junction");
  }

  private static step(repository: GitRepositoryFixture): ShapesStep {
    return new ShapesStep(new Git(new ProcessRunner(), repository.directory));
  }
}
