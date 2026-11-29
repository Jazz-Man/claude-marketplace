// import { denyRead } from "./deny-read.ts";
// import { denyWrite } from "./deny-write.ts";
import { pathsToRules, unique } from "../utils.ts";

const gitWriteCommands = [
  "add",
  "commit",
  "push",
  "pull",
  // "merge",
  // "rebase",
  // "reset",
  // "revert",
  // "checkout",
  // "switch",
  // "stash",
  // "cherry-pick",
  // "restore",
  // "clean",
  // "rm",
  // "mv",
  // "tag v",
  // "branch -D ",
  "submodule update",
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
  // ...pathsToRules(denyRead, "Read"),
  // ...pathsToRules(denyWrite, "Edit"),
  // ...pathsToRules(["~/.ollama/**"], "Edit"),
  ...pathsToRules(gitWriteCommands, "Bash"),
  ...pathsToRules(disableCommands, "Bash"),
  ...pathsToRules(ollamaModelCommands, "Bash"),
  ...pathsToRules(ghCommands, "Bash"),
]);
