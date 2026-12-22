/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import fs from "node:fs";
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
  public async namesSyntaxErrorsInSourceAndPackageDeclarationsWithoutTheCallersCompilerAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const base = repository.commit({ "README.md": "hello" });
    const head = repository.commit({
      "bad.ts": "export const value = ;",
      "uses.ts": "import type { Item } from '@example/items';"
    });
    repository.write({ "node_modules/@example/items/index.d.ts": "export type Item = ;" });
    const result = await ShapesStepTests.step(repository).runAsync([base, head]);
    Assert.isFalse(result.isSuccessful);
    const { default: compiler } = await import("typescript6");
    Assert.isTrue(result.message.includes(`bad.ts:1: TypeScript ${compiler.version} cannot parse this file (TS1109).`), result.message);
    Assert.isTrue(result.message.includes(`node_modules/@example/items/index.d.ts:1: TypeScript ${compiler.version} cannot parse a declaration from package @example/items (TS1110).`),
      result.message);
    Assert.isFalse(result.message.includes("uses.ts:"));
  }

  @TestMethod
  public async namesTheChangedLineAndRemedyForEachShapeWithoutReportingOldCodeAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const old = "function old(): void {}\n";
    const base = repository.commit({
      "tests/runs.ts": old,
      "src/view.ts": "export interface IView { active(): boolean }",
      "src/noldova.storage/src/api/index.d.ts": "export interface IItem { readonly size: number }"
    });
    const head = repository.commit({
      "gone.ts": "export {};",
      "tests/status.ts": ShapesStepTests.siblingAndExternalOptions(),
      "body.ts": ShapesStepTests.wireTypes(),
      "tests/options.ts": ShapesStepTests.uncertainReturnsAndHelpers(),
      "tests/runs.ts": old + [
        "const runs: (readonly [number, number | null, string | null, string])[] = [];",
        "class Files { folders(): { readonly data: string; readonly work: string } { throw Error(); } }",
        "function addressOf(id: number): string { return String(id); }",
        "const create = () => new Files();",
        "const read = function () { return 1; };",
        "const readValue: { value: number } = { value: 1 };",
        "const local: { [key: string]:",
        "  { version: string } } = {};"
      ].join("\n"),
      "src/views.ts": [
        "import type { IView } from './view.js';",
        "const view: IView = { active: () => true };",
        "class Factory {",
        "  create(): IView | null { return Math.random() ? { active: () => false } : null; }",
        "  read(): Promise<IView> { return Promise.resolve({ active: () => true }); }",
        "  async readAsync(): Promise<IView> { return { active: () => true }; }",
        "  arrow = async (): Promise<IView> => ({ active: () => false });",
        "  wait() { return new Promise<IView>(resolve => resolve({ active: () => true })); }",
        "  value(): IView | string { return { active: () => false }; }",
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
    repository.write({ "node_modules/typescript/package.json": '{"version":"7.0.2"}' });
    repository.write({ "node_modules/outside/index.d.ts": "export interface Options { once: boolean }" });
    fs.renameSync(path.join(repository.directory, "gone.ts"), path.join(repository.directory, "elsewhere.ts"));
    const step = ShapesStepTests.step(repository);
    const result = await step.runAsync([base, head]);
    Assert.isFalse(result.isSuccessful);
    const lines = result.message.split("\n");
    Assert.areEqual(19, lines.length, result.message);
    for (const prefix of ["gone.ts:1: TypeScript could not read", "tests/status.ts:6: Use an instance of a named class implementing this interface.",
      "tests/runs.ts:2: Replace this tuple", "tests/runs.ts:3: Replace this anonymous", "tests/runs.ts:4: Move", "tests/runs.ts:5: Move",
      "tests/runs.ts:6: Move", "tests/runs.ts:7: Replace", "tests/runs.ts:8: Replace", "tests/runs.ts:9: Replace",
      "src/views.ts:2: Use", "src/views.ts:4: Use", "src/views.ts:5: Use",
      "src/views.ts:6: Use", "src/views.ts:7: Use", "src/views.ts:8: Use", "src/views.ts:9: Use", "scripts/join.ts:2: Return", "scripts/join.ts:4: Return"])
      Assert.isTrue(lines.some(t => t.startsWith(prefix)), result.message);
    Assert.isTrue((await step.runAsync([head, head])).isSuccessful);
  }

  private static siblingAndExternalOptions(): string {
    return [
      "import type { IItem } from '@noldova/storage';",
      "import type { Options } from 'outside';",
      "const options: Options = { once: true };",
      "type Choice = IItem | Options;",
      "const mixed: Choice = { once: false };",
      "class Store { read(): Promise<IItem> { return Promise.resolve({ size: 1 }); } }"
    ].join("\n");
  }

  private static wireTypes(): string {
    return [
      "const body: { readonly resource_url: string } | null = Math.random() ? JSON.parse('{}') : null;",
      "const parsed: { id: number } = JSON.parse('{}');",
      "const manifest = JSON.parse('{}') as { version: string };",
      "const record = <{ value: string }>JSON.parse('{}');",
      "const pair = JSON.parse('[]') as [string, number];",
      "const nested: { user: { id: string } } = JSON.parse('{}');",
      "const rows: { id: number }[] = JSON.parse('[]');",
      "const lock = JSON.parse('{}') as { packages: { [name: string]: { version: string } } };",
      "const packages: { [name: string]: { version: string } } = JSON.parse('{}');",
      "const versions = JSON.parse('{}') as Record<string, { version: string }>;"
    ].join("\n");
  }

  private static uncertainReturnsAndHelpers(): string {
    return [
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
    ].join("\n");
  }

  private static step(repository: GitRepositoryFixture): ShapesStep {
    return new ShapesStep(new Git(new ProcessRunner(), repository.directory));
  }
}
