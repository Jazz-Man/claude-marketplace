import type { SanboxConfig } from "@cc-sdd/agent-types";
import { credentialEnvVars } from "../lists/credential-env-vars";
import { credentialFiles } from "../lists/credential-files";

export const sanbox: SanboxConfig = {
  allowAppleEvents: false,
  allowUnsandboxedCommands: false,
  autoAllowBashIfSandboxed: true,
  credentials: {
    envVars: credentialEnvVars,
    files: credentialFiles.map((file) => ({
      mode: "deny",
      path: file,
    })),
  },
};
