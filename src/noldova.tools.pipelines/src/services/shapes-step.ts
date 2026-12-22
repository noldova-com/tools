/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from "node:path";

import type { IStep } from "../interfaces/i-step.js";
import { StepResult } from "../models/step-result.js";
import { Resources } from "../resources.js";
import type { Git } from "./git.js";
import { ShapeCheck } from "./shape-check.js";

export class ShapesStep implements IStep {
  private readonly git: Git;

  public readonly name: string = Resources.shapesStepName;
  public readonly usage: string = Resources.shapesStepUsage;

  public constructor(git: Git) {
    this.git = git;
  }

  public async runAsync(values: readonly string[]): Promise<StepResult> {
    const [base, head, ...rest] = values;
    if (Object.isUndefined(base) || Object.isUndefined(head) || rest.length > 0)
      return StepResult.failed(Resources.formatStepValuesInvalid(this.name, this.usage));
    for (const commit of values) {
      if (!Resources.commitPattern.test(commit))
        return StepResult.failed(Resources.formatCommitInvalid(commit));
      if (!await this.git.hasCommitAsync(commit))
        return StepResult.failed(Resources.formatCommitMissing(commit));
    }
    const current = await this.git.readHeadAsync();
    if (current !== head)
      return StepResult.failed(Resources.formatHeadDiffers(current, head));

    const root = path.resolve(this.git.workingDirectory);
    const { default: compiler } = await import("typescript6");
    const lines = await this.git.changedLinesAsync(base, head, Resources.scriptPatterns);
    const findings = new ShapeCheck(compiler, root).inspect(lines);
    return findings.length === 0 ? StepResult.succeeded(Resources.formatShapesChecked(lines.size)) : StepResult.failed(findings.join(Resources.lineSeparator));
  }
}
