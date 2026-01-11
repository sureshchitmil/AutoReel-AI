import {
  defineConfig
} from "../../../chunk-ZBXZQ7PU.mjs";
import "../../../chunk-6QZW5TDQ.mjs";
import {
  init_esm
} from "../../../chunk-SNESNKQK.mjs";

// trigger.config.ts
init_esm();
var trigger_config_default = defineConfig({
  project: "proj_ikzrvvhpsnpiijkggyuu",
  runtime: "node",
  logLevel: "log",
  // Set the maxDuration to 300 seconds (5 minutes) to allow for video processing
  maxDuration: 300,
  retries: {
    enabledInDev: true,
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 1e3,
      maxTimeoutInMs: 1e4,
      factor: 2,
      randomize: true
    }
  },
  dirs: ["./jobs"],
  build: {}
});
var resolveEnvVars = void 0;
export {
  trigger_config_default as default,
  resolveEnvVars
};
//# sourceMappingURL=trigger.config.mjs.map
