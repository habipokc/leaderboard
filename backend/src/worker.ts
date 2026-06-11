import "dotenv/config";
import { Worker } from "bullmq";
import { distributeWeek } from "./services/distribution.service.js";
import { getDistributionConnection, getDistributionQueue } from "./lib/queue.js";

const connection = getDistributionConnection();

const worker = new Worker(
  "distribution",
  async () => {
    const result = await distributeWeek();
    console.log("distribution job result:", result);
    return result;
  },
  { connection },
);

worker.on("failed", (job, err) => {
  console.error(`distribution job ${job?.id ?? "?"} failed:`, err);
});

const cron = process.env.DISTRIBUTION_CRON ?? "59 23 * * 0";
await getDistributionQueue().add(
  "end-week",
  {},
  { repeat: { pattern: cron }, jobId: "weekly-distribution" },
);

console.log(`distribution worker started (cron: ${cron})`);
