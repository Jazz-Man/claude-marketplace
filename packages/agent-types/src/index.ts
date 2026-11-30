import type { HookEvent, Settings } from "@anthropic-ai/claude-agent-sdk";

export type {
  HookEvent,
  PreModelSwitchHookSpecificOutput,
  PreToolUseHookInput,
  PreToolUseHookSpecificOutput,
  Settings,
  SyncHookJSONOutput,
} from "@anthropic-ai/claude-agent-sdk";

export type SkillHooksConfig = NonNullable<Settings["hooks"]>;
export type HookMatcherGroup = SkillHooksConfig[string][number];
export type DeclarativeHandler = NonNullable<HookMatcherGroup["hooks"]>[number];

type HookOf<K extends DeclarativeHandler["type"]> = Extract<
  DeclarativeHandler,
  { type: K }
>;
export type CommandHook = HookOf<"command">;
export type HttpHook = HookOf<"http">;
export type McpToolHook = HookOf<"mcp_tool">;
export type PromptHook = HookOf<"prompt">;
export type AgentHook = HookOf<"agent">;

export type SkillHooks = Partial<Record<HookEvent, HookMatcherGroup[]>>;

export type SanboxConfig = NonNullable<Settings["sandbox"]>;
export type SanboxCredentialsConfig = NonNullable<SanboxConfig["credentials"]>;

export type SanboxCredentialsFileConfig = NonNullable<
  SanboxCredentialsConfig["files"]
>[number];

export type SanboxCredentialsEnvVarsConfig = NonNullable<
  SanboxCredentialsConfig["envVars"]
>[number];

export type PermissionsConfig = NonNullable<Settings["permissions"]>;
