import { Queue, type ConnectionOptions } from "bullmq";

let queue: Queue | undefined;

// BullMQ kendi ioredis bağlantısını bu seçeneklerden kurar. Bir Redis instance'ı
// geçmek yerine ConnectionOptions vermek, bullmq'nun bundle ettiği ioredis sürümü
// ile projedeki sürüm arasındaki tip çakışmasını önler. Blocking komutlar için
// maxRetriesPerRequest: null zorunlu.
export function getDistributionConnection(): ConnectionOptions {
  const url = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
  return {
    host: url.hostname,
    port: Number(url.port) || 6379,
    maxRetriesPerRequest: null,
  };
}

export function getDistributionQueue(): Queue {
  queue ??= new Queue("distribution", { connection: getDistributionConnection() });
  return queue;
}
