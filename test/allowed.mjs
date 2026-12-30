#!/usr/bin/env node
// writes allowed.json, what Phigros++'s sandbox gives a mod, from a clone of it:
//   node allowed.mjs <PhigrosPlusPlus>
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const clone = process.argv[2];
const read = (file) => fs.readFileSync(path.join(clone, "phigrospp/samuelle", file), "utf8");
const source = read("globals.lua");

// the names in `local X = "a b " .. "c d"`
function names(variable) {
  const [, text] = source.match(new RegExp(`^local ${variable} = ((?:"[^"]*"\\s*(?:\\.\\.\\s*)?)+)`, "m"));
  return [...text.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join("").trim().split(/\s+/);
}

// the keys of the table after `start` in the source, up to `end`
function keys(start, end) {
  const from = source.indexOf(start);
  const body = source.slice(from, source.indexOf(end, from));
  const found = [...body.matchAll(/^ {4}(\w+) = /gm)].map((m) => m[1]);
  if (!found.length) throw new Error(`nothing found after ${start}`);
  return found;
}

const classes = {};
let section;
for (const line of read("classes.txt").split("\n")) {
  section = line.match(/^\[(\w+)\]$/)?.[1] ?? section;
  const [, name, rest] = line.match(/^([\w.`]+)(.*)$/) ?? [];
  if (name) classes[name] = { game: section === "game", refused: [...rest.matchAll(/ -([\w.]+)/g)].map((m) => m[1]) };
}

const [, icons] = fs.readFileSync(path.join(clone, "api.lua"), "utf8").match(/^---@alias Icon (.*)$/m);

const allowed = {
  version: fs.readFileSync(path.join(clone, "phigrospp/VERSION"), "utf8").trim(),
  commit: execFileSync("git", ["-C", clone, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  lua: [...names("LUA"), "_G", "string", "math", "table", "utf8", "os", "coroutine", "debug", "CS", "il2cpp",
    "collectgarbage", "setmetatable", "getmetatable", "load", "require", "print", "skin", "phigrospp"],
  string: names("STRING"),
  os: ["clock", "date", "difftime", "time"],
  api: [...names("API"), ...keys("add(env, {", "\n  })")],
  phigrospp: [...names("PHIGROSPP"), ...names("PURE"), "json", "crypto", "frame", "root", "charts", "modifiers", "replay",
    "ui", ...keys("add(p, {", "\n  })")],
  ui: [...names("UI"), "dialog", ...keys("p.ui = add(", "\n  })")],
  replay: [...names("REPLAY"), "state"],
  charts: names("CHARTS"),
  modifiers: names("MODIFIERS"),
  icons: [...icons.matchAll(/"([^"]+)"/g)].map((m) => m[1]),
  classes,
};
fs.writeFileSync(new URL("allowed.json", import.meta.url), JSON.stringify(allowed, null, 1) + "\n");
