import { defineConfig } from "@trigger.dev/sdk/v3";

export default defineConfig({
    project: "proj_ikzrvvhpsnpiijkggyuu",
    runtime: "node",
    logLevel: "log",
    // Set the maxDuration to 300 seconds (5 minutes) to allow for video processing
    maxDuration: 300,
    retries: {
        enabledInDev: true,
        default: {
            maxAttempts: 3,
            minTimeoutInMs: 1000,
            maxTimeoutInMs: 10000,
            factor: 2,
            randomize: true,
        },
    },
    dirs: ["./jobs"],
    build: {
        external: ["ffmpeg-static", "fluent-ffmpeg"],
    },
});
