import { io, type Socket } from "socket.io-client";

// Socket origin'i: prod'da same-origin (nginx /socket.io proxy'ler), dev'de API origin'i.
// VITE_API_URL'in sonundaki "/api"yi atarak origin türetiriz; boş kalırsa same-origin.
const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? API_URL.replace(/\/api\/?$/, "");

let socket: Socket | undefined;

// Tek (singleton) bağlantı — tüm uygulama paylaşır. socket.io-client kopukluğu
// otomatik yeniden bağlar; o sırada React Query polling fallback devreye girer.
export function getSocket(): Socket {
  socket ??= io(SOCKET_URL || undefined, {
    transports: ["websocket", "polling"],
  });
  return socket;
}
