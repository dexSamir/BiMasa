import { io } from "socket.io-client";
export const socket = io({
  transports: ["websocket"],
  autoConnect: false,
  auth: (cb) => {
    const key = () => sessionStorage.familyKey ?? localStorage.familyKey;
    if (key() || !navigator.locks) return cb({ key: key() });
    // Serialize first use across tabs until the server assigns the guest key.
    void navigator.locks.request("bimasa-guest", async () => {
      if (key()) return cb({ key: key() });
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timeout);
          socket.off("key", done);
          socket.off("connect_error", done);
          resolve();
        };
        const timeout = setTimeout(done, 5000);
        socket.once("key", done);
        socket.once("connect_error", done);
        cb({});
      });
    });
  },
});
socket.on("key", (k) => {
  sessionStorage.familyKey = k;
  localStorage.familyKey = k;
});
socket.on("connect", () => {
  if (sessionStorage.familyKey && !localStorage.familyKey)
    localStorage.familyKey = sessionStorage.familyKey;
});
