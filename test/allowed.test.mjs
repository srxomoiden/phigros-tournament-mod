// what the sandbox lets a mod use, checked over all of its code: the fake game only sees the lines that run
import fs from "node:fs";
import path from "node:path";
import luaparse from "luaparse";
import { expect, test } from "vitest";
import { ALLOWED, MOD } from "./game.mjs";

/** the names of the game a Lua source uses, as "phigrospp.ui.text" or "CS.UnityEngine.Object" */
function uses(source) {
  const found = new Set();
  const aliases = new Map(); // local ui = phigrospp.ui
  const chain = (node) => {
    if (node.type === "Identifier") return node.isLocal ? aliases.get(node.name) : node.name;
    if (node.type !== "MemberExpression") return undefined;
    const base = chain(node.base);
    return base && `${base}.${node.identifier.name}`;
  };
  const visit = (node) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    if (node.type === "LocalStatement") {
      node.variables.forEach((v, i) => {
        const name = node.init[i] && chain(node.init[i]);
        if (name) aliases.set(v.name, name);
      });
    }
    const name = (node.type === "Identifier" || node.type === "MemberExpression") && chain(node);
    if (name) {
      found.add(name);
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "identifier" && node.type === "MemberExpression") continue;
      if (key === "key" && node.type === "TableKeyString") continue;
      visit(value);
    }
  };
  visit(luaparse.parse(source, { luaVersion: "5.3", scope: true }).body);
  return found;
}

function refused(name) {
  const [top, second, third] = name.split(".");
  if (!ALLOWED.lua.includes(top) && !ALLOWED.api.includes(top)) return true;
  if (top === "CS") return !Object.keys(ALLOWED.classes).some((c) => name === `CS.${c}` || name.startsWith(`CS.${c}.`) || `CS.${c}`.startsWith(`${name}.`));
  if (second && (top === "string" || top === "os")) return !ALLOWED[top].includes(second);
  if (top !== "phigrospp" || !second) return false;
  if (!ALLOWED.phigrospp.includes(second)) return true;
  return Boolean(third && ["ui", "replay", "charts", "modifiers"].includes(second) && !ALLOWED[second].includes(third));
}

const files = fs.readdirSync(MOD, { recursive: true }).filter((name) => name.endsWith(".lua"));

test("the check finds what isn't for mods", () => {
  const source = `local ui, UE = phigrospp.ui, CS.UnityEngine
    print(ui.text, ui.safeDialog, phigrospp.request, UE.Screen.width, UE.GUIUtility, io.open, os.execute, ("x"):rep(2), stats().combo)
    local function f(io) return io.open end
    return { request = 1, debug.traceback }`;
  expect([...uses(source)].filter(refused).sort()).toEqual(
    ["CS.UnityEngine.GUIUtility", "io.open", "os.execute", "phigrospp.request", "phigrospp.ui.safeDialog"]);
});

test.each(files)("%s only uses names the sandbox gives", (file) => {
  expect([...uses(fs.readFileSync(path.join(MOD, file), "utf8"))].filter(refused)).toEqual([]);
});

test("every file is Lua 5.4 text without what only the tests give", () => {
  for (const file of files) expect(fs.readFileSync(path.join(MOD, file), "utf8")).not.toMatch(/\bHOST\b|\bCALL\b/);
});
