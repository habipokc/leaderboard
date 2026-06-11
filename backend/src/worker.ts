import "dotenv/config";
import { Worker } from "bullmq";
import { distributeWeek } from "./services/distribution.service.js";
import { getDistributionConnection, getDistributionQueue } from "./lib/queue.js";
import { getSimConfig, simulateTick } from "./services/simulator.service.js";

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

// Trafik simülatörü: her saniye sim flag'lerini oku, açıksa rate kadar earn üret.
// Kontrol decoupled — admin /sim/start|stop Redis flag'lerini değiştirir, bu loop yansıtır.
let simBusy = false;
setInterval(() => {
  if (simBusy) return; // önceki tick bitmediyse üst üste binme
  simBusy = true;
  void (async () => {
    try {
      const { enabled, rate } = await getSimConfig();
      if (enabled && rate > 0) {
        const done = await simulateTick(rate);
        console.log(`sim tick: ${done}/${rate} earns`);
      }
    } catch (err) {
      console.error("sim tick failed:", err);
    } finally {
      simBusy = false;
    }
  })();
}, 1000);
