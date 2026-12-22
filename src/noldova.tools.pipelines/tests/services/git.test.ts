/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { Assert, TestClass, TestData, TestMethod } from "@noldova/context.testing";
import { Git, ProcessException, ProcessResult, ProcessRunner } from "@noldova/tools.pipelines";

import { GitRepositoryFixture } from "./git-repository.fixture.js";

class FixedProcessRunner extends ProcessRunner {
  private readonly result: ProcessResult;

  public constructor(result: ProcessResult) {
    super();

    this.result = result;
  }

  public override async runAsync(): Promise<ProcessResult> {
    return this.result;
  }
}

@TestClass
export class GitTests {
  @TestMethod
  public async reportsOnlyNewLinesInTheNewPathsAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const first = repository.commit({ "old.ts": "one\ntwo\nthree\nfour\nfive\nsix\n", "short.ts": "keep\nremove\n", "gone.ts": "gone\n" });
    const git = GitTests.createGit(repository);
    fs.renameSync(path.join(repository.directory, "old.ts"), path.join(repository.directory, "new name.ts"));
    fs.unlinkSync(path.join(repository.directory, "gone.ts"));
    const second = repository.commit({ "new name.ts": "one\nnew\nthree\nfour\nfive\nsix\nseven\neight\n", "short.ts": "keep\n", "added.ts": "one\n", "other.md": "text\n" });

    const lines = await git.changedLinesAsync(first, second, ["*.ts"]);

    Assert.areEqual(2, lines.size);
    Assert.areEqual("2,7,8", [...lines.get("new name.ts") ?? []].join(","));
    Assert.areEqual("1", [...lines.get("added.ts") ?? []].join(","));
    Assert.areEqual(0, (await git.changedLinesAsync(second, second, ["*.ts"])).size);
  }

  @TestData("invalid")
  @TestData(":100644 100644 a b M\0file.ts\0\0missing")
  @TestData(":100644 100644 a b M\0file.ts\0\0diff --git a b\ndiff --git c d")
  @TestMethod
  public async rejectsMismatchedPatchAndPathCountsAsync(output: string): Promise<void> {
    const git = new Git(new FixedProcessRunner(new ProcessResult(0, output, "")), ".");

    await Assert.throwsAsync(() => git.changedLinesAsync("base", "head", ["*.ts"]), ProcessException);
  }

  @TestMethod
  public async ignoresSymbolicLinkTargetsAsync(): Promise<void> {
    const output = ":000000 120000 0000000 abcdef0 A\0link.ts\0\0diff --git a/link.ts b/link.ts\n@@ -0,0 +1 @@\n+target";
    const git = new Git(new FixedProcessRunner(new ProcessResult(0, output, "")), ".");

    Assert.areEqual(0, (await git.changedLinesAsync("base", "head", ["*.ts"])).size);
  }

  @TestMethod
  public async commitsEveryChangeToATrackedFileAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const first = repository.commit({ "a.txt": "a\n", "b.txt": "b\n" });
    repository.write({ "a.txt": "changed\n", "c.txt": "untracked\n" });

    await GitTests.createGit(repository).commitAllAsync("Change a");

    Assert.areNotEqual(first, repository.readHead());
    Assert.areEqual("?? c.txt\n", execFileSync("git", ["status", "--porcelain"], { cwd: repository.directory, encoding: "utf8" }));
  }

  @TestMethod
  public async readsACommitsCommitterAndSubjectAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const first = repository.commit({ "a.txt": "a\n" });
    repository.commit({ "b.txt": "b\n" });
    const git = GitTests.createGit(repository);

    Assert.areEqual("pipelines-tests@example.com", await git.readCommitterAsync(first));
    Assert.areEqual(execFileSync("git", ["log", "-1", "--format=%s", first], { cwd: repository.directory, encoding: "utf8" }).trim(), await git.readSubjectAsync(first));
    Assert.areEqual(execFileSync("git", ["log", "-1", "--format=%s"], { cwd: repository.directory, encoding: "utf8" }).trim(), await git.readSubjectAsync("HEAD"));
  }

  @TestMethod
  public async rejectsReadingACommitTheCloneDoesNotHoldAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    repository.commit({ "a.txt": "a\n" });
    const git = GitTests.createGit(repository);

    await Assert.throwsAsync(() => git.readCommitterAsync("0123456789abcdef0123456789abcdef01234567"), ProcessException);
    await Assert.throwsAsync(() => git.readSubjectAsync("0123456789abcdef0123456789abcdef01234567"), ProcessException);
  }

  @TestMethod
  public async rejectsACommitWithNothingToCommitAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    repository.commit({ "a.txt": "a\n" });

    const exception = await Assert.throwsAsync(() => GitTests.createGit(repository).commitAllAsync("Nothing"), ProcessException);

    Assert.areEqual("git", exception.program);
  }

  @TestMethod
  public async findsACommitByItsIdAndByAReferenceAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit({ "version.json": "{}" });
    repository.setMain(commit);
    const git = GitTests.createGit(repository);

    Assert.isTrue(await git.hasCommitAsync(commit));
    Assert.isTrue(await git.hasCommitAsync("refs/remotes/origin/main"));
  }

  @TestData("0123456789abcdef0123456789abcdef01234567")
  @TestData("refs/remotes/origin/main")
  @TestMethod
  public async findsNoCommitThatTheCloneDoesNotHoldAsync(revision: string): Promise<void> {
    using repository = GitRepositoryFixture.create();
    repository.commit({ "version.json": "{}" });

    Assert.isFalse(await GitTests.createGit(repository).hasCommitAsync(revision));
  }

  @TestMethod
  public async findsNoCommitForATreeOrAFileAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit({ "version.json": "{}" });
    const git = GitTests.createGit(repository);

    Assert.isFalse(await git.hasCommitAsync(`${commit}^{tree}`));
    Assert.isFalse(await git.hasCommitAsync(`${commit}:version.json`));
  }

  @TestMethod
  public async findsTheFilesACommitHoldsAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const first = repository.commit({ "version.json": "{}" });
    const second = repository.commit({ "README.md": "# Example\n" });
    const git = GitTests.createGit(repository);

    Assert.isTrue(await git.hasFileAsync(first, "version.json"));
    Assert.isFalse(await git.hasFileAsync(first, "README.md"));
    Assert.isTrue(await git.hasFileAsync(second, "README.md"));
    Assert.isFalse(await git.hasFileAsync(second, "missing.json"));
  }

  @TestMethod
  public async findsNoFileForAFolderAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit({ "version.json/version.json": "{}" });
    const git = GitTests.createGit(repository);

    Assert.isFalse(await git.hasFileAsync(commit, "version.json"));
    Assert.isTrue(await git.hasFileAsync(commit, "version.json/version.json"));
  }

  @TestMethod
  public async takesAValueThatStartsWithADashAsARevisionAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    repository.setMain(repository.commit({ "version.json": "{}" }));
    const git = GitTests.createGit(repository);

    Assert.isFalse(await git.hasCommitAsync("--all"));
    Assert.isFalse(await git.hasFileAsync("--all", "version.json"));
  }

  @TestMethod
  public async tellsWhetherACommitIsInAnotherCommitsHistoryAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const first = repository.commit({ "version.json": "{}" });
    const second = repository.commit({ "README.md": "# Example\n" });
    const git = GitTests.createGit(repository);

    Assert.isTrue(await git.isAncestorAsync(first, second));
    Assert.isTrue(await git.isAncestorAsync(second, second));
    Assert.isFalse(await git.isAncestorAsync(second, first));
  }

  @TestMethod
  public async listsTheFilesInAFolderAndItsFoldersAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit({ "README.md": "# Example\n", "src/a/package.json": "{}", "src/a/tests/package.json": "{}", "src/b.json": "{}", "srcs/c.json": "{}" });
    const git = GitTests.createGit(repository);

    Assert.areEqual("src/a/package.json,src/a/tests/package.json,src/b.json", (await git.listFilesAsync(commit, "src")).join(","));
    Assert.areEqual(0, (await git.listFilesAsync(commit, "missing")).length);
  }

  @TestMethod
  public async readsTheCommitTheCheckoutIsAtAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    repository.commit({ "version.json": "{}" });
    const second = repository.commit({ "README.md": "# Example\n" });

    Assert.areEqual(second, await GitTests.createGit(repository).readHeadAsync());
  }

  @TestMethod
  public async listsNoChangeForACheckoutAsCommittedAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    repository.commit({ "README.md": "Read me.\n" });

    Assert.areEqual(0, (await GitTests.createGit(repository).listChangesAsync()).length);
  }

  @TestMethod
  public async listsEachChangeAsGitWritesItAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    repository.commit({ "README.md": "Read me.\n" });
    repository.write({ "README.md": "Changed.\n", "notes.txt": "notes\n" });

    Assert.areEqual("[\" M README.md\",\"?? notes.txt\"]", JSON.stringify(await GitTests.createGit(repository).listChangesAsync()));
  }

  @TestMethod
  public async listsEachTrackedFileWithItsLineEndingsAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit({ "crlf.txt": "a\r\n", "mixed.txt": "a\r\nb\n" });
    repository.commit({ ".gitattributes": "* text=auto eol=lf\n*.png -text\n*.dat binary\n", "a b.txt": "a\n", "empty.txt": "", "image.png": "a\n", "data.dat": "a\n", "data.bin": "a\0b" });
    repository.addSymbolicLink("link", "a.txt");
    repository.addSubmodule("module", commit);

    const files = await GitTests.createGit(repository).listTrackedFilesAsync();

    Assert.areEqual(
      ".gitattributes lf text|a b.txt lf text|crlf.txt crlf text|data.bin -text|data.dat lf|empty.txt none text|image.png lf|link |mixed.txt mixed text|module ",
      files.map(t => `${t.filePath} ${t.lineEndings}${t.isText ? " text" : ""}`).join("|"));
  }

  @TestMethod
  public async readsTheEndOfAFileAsTheCheckoutHoldsItAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    repository.write({ "a.txt": "abc\n", "b.txt": "b", "empty.txt": "" });
    const git = GitTests.createGit(repository);

    Assert.areEqual("c\n", (await git.readCheckoutFileEndAsync("a.txt", 2))?.toString("utf8"));
    Assert.areEqual("b", (await git.readCheckoutFileEndAsync("b.txt", 2))?.toString("utf8"));
    Assert.areEqual(0, (await git.readCheckoutFileEndAsync("empty.txt", 2))?.length);
    Assert.isNull(await git.readCheckoutFileEndAsync("missing.txt", 2));
    Assert.isNull(await git.readCheckoutFileEndAsync(".git", 2));
  }

  @TestMethod
  public async readsAFileAsTheCommitHoldsItAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const first = repository.commit({ "version.json": "{\n  \"version\": \"0.0.3\"\n}\n" });
    const second = repository.commit({ "version.json": "{ \"version\": \"0.0.4\" }" });
    const git = GitTests.createGit(repository);

    Assert.areEqual("{\n  \"version\": \"0.0.3\"\n}\n", await git.readFileAsync(first, "version.json"));
    Assert.areEqual("{ \"version\": \"0.0.4\" }", await git.readFileAsync(second, "version.json"));
  }

  @TestMethod
  public async rejectsReadingAFileTheCommitDoesNotHoldAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    const commit = repository.commit({ "version.json": "{}" });

    const exception = await Assert.throwsAsync(() => GitTests.createGit(repository).readFileAsync(commit, "missing.json"), ProcessException);

    Assert.areEqual("git", exception.program);
    Assert.isTrue(exception.message.startsWith(`"git cat-file blob --end-of-options ${commit}:missing.json" failed with exit code 128: `), exception.message);
  }

  @TestMethod
  public async rejectsWhenGitFailsOutsideACloneAsync(): Promise<void> {
    const directory = GitRepositoryFixture.createDirectory();
    try {
      const git = new Git(new ProcessRunner(), directory);

      const exception = await Assert.throwsAsync(() => git.isAncestorAsync("HEAD", "HEAD"), ProcessException);

      Assert.isTrue(exception.message.startsWith("\"git merge-base --is-ancestor --end-of-options HEAD HEAD\" failed with exit code 128: "), exception.message);
    }
    finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  }

  @TestMethod
  public async rejectsAFailureWithoutErrorOutputByItsExitCodeAsync(): Promise<void> {
    const git = new Git(new FixedProcessRunner(new ProcessResult(2, "", " \n")), ".");

    const exception = await Assert.throwsAsync(() => git.hasCommitAsync("HEAD"), ProcessException);

    Assert.areEqual("\"git rev-parse --verify --quiet --end-of-options HEAD^{commit}\" failed with exit code 2.", exception.message);
  }

  @TestMethod
  public async rejectsWhenGitCannotStartAsync(): Promise<void> {
    const git = new Git(new ProcessRunner(), "tools-pipelines-missing-directory");

    const exception = await Assert.throwsAsync(() => git.hasCommitAsync("HEAD"), ProcessException);

    Assert.areEqual("git", exception.program);
    Assert.isTrue(exception.message.startsWith("\"git\" could not start: "), exception.message);
  }

  private static createGit(repository: GitRepositoryFixture): Git {
    return new Git(new ProcessRunner(), repository.directory);
  }

  @TestMethod
  public async readsWhereItRunsInsideTheCloneAsync(): Promise<void> {
    using repository = GitRepositoryFixture.create();
    repository.commit({ "src/a.txt": "a" });

    Assert.areEqual("", await new Git(new ProcessRunner(), repository.directory).readPrefixAsync());
    Assert.areEqual("src/", await new Git(new ProcessRunner(), path.join(repository.directory, "src")).readPrefixAsync());
  }
}
