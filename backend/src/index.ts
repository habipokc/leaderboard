import "dotenv/config";
import { createServer } from "node:http";
import { createApp } from "./app.js";
import { initRealtime } from "./lib/realtime.js";

const port = Number(process.env.PORT ?? 3000);
// Socket.IO Express app'in üstüne binemez; ham HTTP server'ı paylaşmaları gerekir.
const server = createServer(createApp());
initRealtime(server);
server.listen(port, () => {
  console.log(`API listening on :${port}`);
});
