import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import ts from "typescript"
import { describe, expect, it } from "vitest"

// Vitest runs with the package root (`admin/`) as the working directory.
const ACTIONS_DIR = join(process.cwd(), "lib", "actions")

type Guard = { name: "requireRole" | "requireSessionUser"; args: string[] }

function guardOf(statement: ts.Statement): Guard | null {
  if (!ts.isExpressionStatement(statement) || !ts.isAwaitExpression(statement.expression))
    return null

  const call = statement.expression.expression
  if (!ts.isCallExpression(call) || !ts.isIdentifier(call.expression)) return null

  const name = call.expression.text
  if (name !== "requireRole" && name !== "requireSessionUser") return null

  return {
    name,
    args: call.arguments.map((argument) => (ts.isStringLiteral(argument) ? argument.text : "")),
  }
}

function exportedAsyncFunctions(source: ts.SourceFile): { name: string; first: ts.Statement }[] {
  const functions: { name: string; first: ts.Statement }[] = []

  for (const statement of source.statements) {
    if (!ts.isFunctionDeclaration(statement) || !statement.name || !statement.body) continue

    const modifiers = ts.getModifiers(statement) ?? []
    const exported = modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    const async = modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword)
    if (!exported || !async) continue

    functions.push({ name: statement.name.text, first: statement.body.statements[0] })
  }

  return functions
}

function actionFiles(): string[] {
  // result.ts and revalidate.ts are shared helpers, not server actions.
  return readdirSync(ACTIONS_DIR)
    .filter((file) => file.endsWith(".ts") && file !== "result.ts" && file !== "revalidate.ts")
    .sort()
}

describe("every server action re-checks the session at the BFF boundary (A-7)", () => {
  it("has action files to audit", () => {
    expect(actionFiles().length).toBeGreaterThan(0)
  })

  for (const file of actionFiles()) {
    it(`${file} guards every exported async action as its first statement`, () => {
      const path = join(ACTIONS_DIR, file)
      const source = ts.createSourceFile(
        path,
        readFileSync(path, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      )
      const actions = exportedAsyncFunctions(source)

      expect(actions.length, `${file} exports no async actions`).toBeGreaterThan(0)

      for (const action of actions) {
        const guard = guardOf(action.first)
        expect(guard, `${file}:${action.name} does not start with a session guard`).not.toBeNull()

        // Never weaken the admin gate to a bare logged-in check.
        if (guard?.name === "requireRole") {
          expect(guard.args, `${file}:${action.name} must require the admin role`).toEqual([
            "admin",
          ])
        }
      }
    })
  }
})
