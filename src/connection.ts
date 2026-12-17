import { io } from "socket.io-client";
export const socket = io({
  transports: ["websocket"],
  autoConnect: false,
  auth: (cb) => cb({ key: sessionStorage.familyKey }),
});
socket.on("key", (k) => (sessionStorage.familyKey = k));
