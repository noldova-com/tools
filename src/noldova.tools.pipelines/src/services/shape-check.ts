/**
 * @license
 * Copyright (c) Noldova.
 *
 * This source code is licensed under the license found in the
 * LICENSE file in the root directory of this source tree.
 */

import path from "node:path";

import type ts from "typescript6";

import { Resources } from "../resources.js";

export class ShapeCheck {
  private readonly compiler: typeof ts;
  private readonly root: string;

  public constructor(compiler: typeof ts, root: string) {
    this.compiler = compiler;
    this.root = root;
  }

  public inspect(lines: ReadonlyMap<string, ReadonlySet<number>>): readonly string[] {
    if (lines.size === 0)
      return [];
    const compiler = this.compiler;
    const declaration = path.join(this.root, Resources.packagesFolderPath, Resources.packageNamePrefix + "*", Resources.declarationFilePath);
    const program = compiler.createProgram([...lines.keys()].map(t => path.join(this.root, t)), {
      allowJs: true, noEmit: true, strict: true, types: [], target: compiler.ScriptTarget.Latest,
      paths: { [Resources.defaultPackageScope + "/*"]: [declaration] },
      module: compiler.ModuleKind.ESNext, moduleResolution: compiler.ModuleResolutionKind.Bundler
    });
    const errors = program.getSourceFiles().flatMap(source => program.getSyntacticDiagnostics(source).map(error => {
      const file = path.relative(this.root, source.fileName).split(path.sep).join("/");
      const line = source.getLineAndCharacterOfPosition(error.start).line + 1;
      const dependency = source.isDeclarationFile ? Resources.packageDeclaration.exec(file) : null;
      return Resources.formatShapeSyntaxError(file, line, compiler.version, error.code, dependency?.[1]);
    }));
    if (errors.length > 0)
      return errors;
    const checker = program.getTypeChecker();
    const findings: string[] = [];
    for (const [file, changed] of lines) {
      const source = program.getSourceFile(path.join(this.root, file));
      if (Object.isUndefined(source)) {
        findings.push(`${file}:1: ${Resources.shapeFileMissing}`);
        continue;
      }
      const visit = (node: ts.Node): void => {
        const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
        if (changed.has(line)) {
          const problem = this.problem(node, checker);
          if (!Object.isNull(problem))
            findings.push(`${file}:${line}: ${problem}`);
        }
        node.forEachChild(visit);
      };
      source.forEachChild(visit);
    }
    return [...new Set(findings)];
  }

  private problem(node: ts.Node, checker: ts.TypeChecker): string | null {
    const compiler = this.compiler;
    if (compiler.isTypeLiteralNode(node) || compiler.isTupleTypeNode(node)) {
      if (this.isWireType(node))
        return null;
      return compiler.isTupleTypeNode(node) ? Resources.tupleType : Resources.anonymousType;
    }
    if (compiler.isFunctionDeclaration(node) && compiler.isSourceFile(node.parent) && node.body && node.name)
      return Resources.freeFunction;
    if (compiler.isVariableDeclaration(node) && compiler.isVariableStatement(node.parent.parent) && compiler.isSourceFile(node.parent.parent.parent)
      && node.initializer && (compiler.isArrowFunction(node.initializer) || compiler.isFunctionExpression(node.initializer)))
      return Resources.freeFunction;
    if (!compiler.isObjectLiteralExpression(node))
      return null;

    const expected = checker.getContextualType(node);
    if (this.isOwnInterface(expected, checker))
      return Resources.interfaceValue;
    const call = node.parent;
    if (compiler.isCallExpression(call) && call.expression.getText() === "Promise.resolve") {
      const result = checker.getContextualType(call);
      if (result && this.isOwnInterface(checker.getAwaitedType(result), checker))
        return Resources.interfaceValue;
    }
    return this.isInternalRecord(node, checker) ? Resources.inferredRecord : null;
  }

  private isOwnInterface(type: ts.Type | undefined, checker: ts.TypeChecker): boolean {
    if (Object.isUndefined(type))
      return false;
    if (type.isUnion()) {
      const flags = this.compiler.TypeFlags;
      const primitives = flags.Null | flags.Undefined | flags.Void | flags.StringLike | flags.NumberLike | flags.BooleanLike
        | flags.BigIntLike | flags.ESSymbolLike;
      const promiseLike = checker.resolveName("PromiseLike", undefined, this.compiler.SymbolFlags.Type, false);
      const alternatives = type.types.filter(t => !(t.flags & primitives) && (!promiseLike || t.getSymbol() !== promiseLike));
      return alternatives.length > 0 && alternatives.every(t => this.isOwnInterface(t, checker));
    }
    const symbol = type.getSymbol();
    if (Object.isUndefined(symbol) || /Json$/iu.test(symbol.name))
      return false;
    return symbol.declarations?.some(t => {
      const file = t.getSourceFile().fileName;
      return this.compiler.isInterfaceDeclaration(t) && file.startsWith(this.root.split(path.sep).join("/") + "/") && !file.includes("/node_modules/");
    }) === true;
  }

  private isWireType(node: ts.Node): boolean {
    const compiler = this.compiler;
    let type = node;
    while (compiler.isTypeNode(type.parent) || compiler.isPropertySignature(type.parent) || compiler.isIndexSignatureDeclaration(type.parent))
      type = type.parent;
    const declaration = type.parent;
    const value = compiler.isAsExpression(declaration) || compiler.isTypeAssertionExpression(declaration)
      ? declaration.expression : compiler.isVariableDeclaration(declaration) ? declaration.initializer : undefined;
    if (Object.isUndefined(value))
      return false;
    const result = compiler.isConditionalExpression(value) ? value.whenTrue : value;
    return compiler.isCallExpression(result) && result.expression.getText() === "JSON.parse";
  }

  private isInternalRecord(node: ts.ObjectLiteralExpression, checker: ts.TypeChecker): boolean {
    const compiler = this.compiler;
    if (!compiler.isReturnStatement(node.parent) || !compiler.isBlock(node.parent.parent))
      return false;
    const callback = node.parent.parent.parent;
    if (!compiler.isArrowFunction(callback) || callback.type)
      return false;
    const call = callback.parent;
    if (!compiler.isCallExpression(call) || !compiler.isPropertyAccessExpression(call.expression) || call.expression.name.text !== "map")
      return false;
    const variable = call.parent;
    if (!compiler.isVariableDeclaration(variable) || variable.type || !compiler.isIdentifier(variable.name)
      || !compiler.isBlock(variable.parent.parent.parent) || !checker.isArrayType(checker.getTypeAtLocation(call.expression.expression)))
      return false;
    return this.onlyUses(variable.name, variable.parent.parent.parent, checker, t => this.readsFieldsOnly(t, checker));
  }

  private onlyUses(name: ts.Identifier, scope: ts.Node, checker: ts.TypeChecker, allowed: (use: ts.Identifier) => boolean): boolean {
    const binding = checker.getSymbolAtLocation(name);
    let used = false;
    let escapes = false;
    const visit = (child: ts.Node): void => {
      if (compiler.isIdentifier(child) && child !== name && child.text === name.text) {
        const parent = child.parent;
        const symbol = compiler.isShorthandPropertyAssignment(parent) ? checker.getShorthandAssignmentValueSymbol(parent) : checker.getSymbolAtLocation(child);
        if (symbol === binding) {
          used = true;
          if (!allowed(child))
            escapes = true;
        }
      }
      child.forEachChild(visit);
    };
    const compiler = this.compiler;
    visit(scope);
    return used && !escapes;
  }

  private readsFieldsOnly(reference: ts.Identifier, checker: ts.TypeChecker): boolean {
    const compiler = this.compiler;
    const parent = reference.parent;
    if (compiler.isForOfStatement(parent) && parent.expression === reference && compiler.isVariableDeclarationList(parent.initializer))
      return parent.initializer.declarations.some(t => compiler.isObjectBindingPattern(t.name));
    if (!compiler.isPropertyAccessExpression(parent) || parent.expression !== reference || !["map", "flatMap"].includes(parent.name.text))
      return false;
    const call = parent.parent;
    if (!compiler.isCallExpression(call) || call.expression !== parent)
      return false;
    const callback = call.arguments[0];
    if (!callback || !compiler.isArrowFunction(callback) || callback.parameters.length > 2)
      return false;
    const parameter = callback.parameters[0];
    if (!parameter)
      return false;
    if (compiler.isObjectBindingPattern(parameter.name))
      return true;
    return compiler.isIdentifier(parameter.name) && this.onlyUses(parameter.name, callback.body, checker,
      t => compiler.isPropertyAccessExpression(t.parent) && t.parent.expression === t);
  }
}
