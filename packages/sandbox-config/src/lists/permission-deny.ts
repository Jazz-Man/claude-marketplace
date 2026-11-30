// import { denyRead } from "./deny-read.ts";

import { pathsToRules, toReadEditRulePath, unique } from "../utils.ts";
import { denyWrite } from "./deny-write.ts";

const gitWriteCommands = [
  "add",
  "commit",
  "push",
  "pull",
  "fetch",
  "hook",
  "init",
  "clone",
].map((cmd) => `git ${cmd}*`);

const ghCommands = ["login", "logout", "refresh", "switch", "token"].map(
  (cmd) => `gh auth ${cmd}*`,
);

const disableCommands = [
  "sudo*",
  "omz*",
  "brew*",
  "nix*",
  "bunx*",
  "npx*",
  "pnpx*",
  "uvx*",
];

const ollamaModelCommands = [
  "create",
  "cp",
  "pull",
  "push",
  "rm",
  "run",
  "stop",
  "signin",
  "signout",
].map((cmd) => `ollama ${cmd}*`);

export const permissionDeny = unique([
  // ...pathsToRules(denyRead.map(toReadEditRulePath), "Read"),
  ...pathsToRules(denyWrite.map(toReadEditRulePath), "Edit"),
  // ...pathsToRules(["**/.git/**"].map(toReadEditRulePath), "Edit"),
  ...pathsToRules(gitWriteCommands, "Bash"),
  ...pathsToRules(disableCommands, "Bash"),
  ...pathsToRules(ollamaModelCommands, "Bash"),
  ...pathsToRules(ghCommands, "Bash"),
]);
