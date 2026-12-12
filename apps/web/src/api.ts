import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";
import { restoreGoogleSession } from "./auth";
import type {
  Ack,
  Command,
  DirectNotice,
  DirectView,
  FriendActivity,
  Invite,
  Profile,
  PublicTable,
  SessionResponse,
  SessionView,
} from "@bimasa/shared";

export async function sessionRequest(
  path = "/api/session",
  body?: object,
): Promise<SessionResponse> {
  const response = await fetch(
    path,
    body === undefined
      ? undefined
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(error?.error ?? "error");
  }
  return response.json() as Promise<SessionResponse>;
}

type ServerEvents = {
  session: (view: SessionView) => void;
  lobby: (tables: PublicTable[]) => void;
  dm: (view: DirectView) => void;
  dmReceipt: (value: Pick<DirectView, "player" | "receipts">) => void;
  dmNotice: (notice: DirectNotice) => void;
  invite: (invite: Invite) => void;
  friendActivity: (notice: FriendActivity) => void;
  session_expired: () => void;
};
type ClientEvents = {
  command: (command: Command, ack: (value: Ack) => void) => void;
  clock: (ack: (serverNow: number) => void) => void;
};
export type ConnectionState =
  | "good"
  | "weak"
  | "connected"
  | "reconnecting"
  | "offline";

type GameSocket = Socket<ServerEvents, ClientEvents>;
let gameSocket: GameSocket | undefined;
let socketModule: Promise<GameSocket> | undefined;

function loadSocket() {
  return (socketModule ??= import("socket.io-client").then(({ io }) => {
    gameSocket = io({ autoConnect: false });
    return gameSocket;
  }));
}

export function useConnection(profile: Profile | null) {
  const [lobby, setLobby] = useState<PublicTable[]>([]);
  const [session, setSession] = useState<SessionView | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [connected, setConnected] = useState(false);
  const [rtt, setRtt] = useState<number | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [canReconnect, setCanReconnect] = useState(true);
  useEffect(() => {
    const onNetwork = () => setOnline(navigator.onLine);
    window.addEventListener("online", onNetwork);
    window.addEventListener("offline", onNetwork);
    return () => {
      window.removeEventListener("online", onNetwork);
      window.removeEventListener("offline", onNetwork);
    };
  }, []);
  const [directReceipts, setDirectReceipts] = useState<
    Record<string, DirectView["receipts"]>
  >({});
  const [direct, setDirect] = useState<Record<string, DirectView>>({});
  const [directNotice, setDirectNotice] = useState<DirectNotice | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [friendActivity, setFriendActivity] = useState<FriendActivity | null>(
    null,
  );
  const [expired, setExpired] = useState(false);
  const [transportLoadFailed, setTransportLoadFailed] = useState(false);
  const id = profile?.id;
  useEffect(() => {
    if (!id) return;
    let active = true;
    let dispose: (() => void) | undefined;
    void loadSocket()
      .then((socket) => {
        if (!active) return;
        dispose = observe(socket);
      })
      .catch(() => {
        if (active) {
          setCanReconnect(false);
          setTransportLoadFailed(true);
        }
      });
    return () => {
      active = false;
      dispose?.();
    };

    function observe(socket: GameSocket) {
      let hasClock = false;
      let previousSequence = -Infinity;
      let engine: typeof socket.io.engine | undefined;
      function sampleClock() {
        const start = performance.now();
        const wall = Date.now();
        const socketId = socket.id;
        socket.volatile.timeout(4000).emit("clock", (error, time) => {
          if (
            error ||
            !active ||
            !socket.connected ||
            socket.id !== socketId ||
            !Number.isFinite(time)
          )
            return;
          const elapsed = performance.now() - start;
          hasClock = true;
          setRtt(Math.round(elapsed));
          setClockOffset(time - wall - elapsed / 2);
        });
      }
      function status() {
        setConnected(false);
        setCanReconnect(socket.active);
        engine?.off("ping", sampleClock);
        if (!socket.connected) {
          hasClock = false;
          setRtt(null);
        } else {
          previousSequence = -Infinity;
          setDirectReceipts({});
          flushDeliveries();
          setExpired(false);
          engine = socket.io.engine;
          engine.on("ping", sampleClock);
          sampleClock();
        }
      }
      function refreshExpired() {
        setSession(null);
        setDirect({});
        setDirectReceipts({});
        setDirectNotice(null);
        setInvite(null);
        setFriendActivity(null);
        setExpired(true);
        void restoreGoogleSession()
          .then((result) => {
            if (active && result?.profile?.id === id) socket.connect();
          })
          .catch(() => {});
      }
      const deliveries = new Map<string, { id: string; time: number }>();
      const acknowledged = new Map<string, string>();
      let deliveryTimer: ReturnType<typeof setTimeout> | undefined;
      function flushDeliveries() {
        deliveryTimer = undefined;
        if (!socket.connected) return;
        for (const [player, message] of deliveries) {
          socket.emit(
            "command",
            { type: "dm.delivered", player, message: message.id },
            (ack) => {
              if (ack.ok) acknowledged.set(player, message.id);
              if (deliveries.get(player)?.id === message.id)
                deliveries.delete(player);
            },
          );
        }
      }
      function updateDirect(value: DirectView) {
        const last = value.messages.at(-1);
        if (last && acknowledged.get(value.player) !== last.id) {
          const previous = deliveries.get(value.player);
          if (!previous || last.time > previous.time)
            deliveries.set(value.player, last);
          deliveryTimer ??= setTimeout(flushDeliveries, 150);
        }
        if (value.receipts)
          setDirectReceipts((current) => ({
            ...current,
            [value.player]: value.receipts,
          }));
        setDirect((current) => ({ ...current, [value.player]: value }));
      }
      function updateSession(view: SessionView) {
        if (view.sequence !== undefined) {
          if (view.sequence <= previousSequence) return;
          previousSequence = view.sequence;
        }
        if (!hasClock) setClockOffset(view.serverNow - Date.now());
        setSession(view);
        setConnected(socket.connected);
        setDirectReceipts((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([player]) =>
              view.friends.some((friend) => friend.id === player),
            ),
          ),
        );
        for (const player of deliveries.keys())
          if (!view.friends.some((friend) => friend.id === player))
            deliveries.delete(player);
        setDirect((current) => {
          const friendIds = new Set(view.friends.map(({ id }) => id));
          const entries = Object.entries(current);
          const authorized = entries.filter(([player]) =>
            friendIds.has(player),
          );
          return authorized.length === entries.length
            ? current
            : Object.fromEntries(authorized);
        });
      }
      socket.on("connect", status);
      socket.on("disconnect", status);
      socket.on("connect_error", status);
      socket.on("session", updateSession);
      socket.on("lobby", setLobby);
      const updateReceipt = (value: Pick<DirectView, "player" | "receipts">) =>
        setDirectReceipts((current) => ({
          ...current,
          [value.player]: value.receipts,
        }));
      socket.on("dmReceipt", updateReceipt);
      socket.on("dm", updateDirect);
      socket.on("dmNotice", setDirectNotice);
      socket.on("invite", setInvite);
      socket.on("friendActivity", setFriendActivity);
      socket.on("session_expired", refreshExpired);
      socket.connect();
      return () => {
        if (deliveryTimer) clearTimeout(deliveryTimer);
        engine?.off("ping", sampleClock);
        socket.off("connect", status);
        socket.off("disconnect", status);
        socket.off("connect_error", status);
        socket.off("session", updateSession);
        socket.off("lobby", setLobby);
        socket.off("dmReceipt", updateReceipt);
        socket.off("dm", updateDirect);
        socket.off("dmNotice", setDirectNotice);
        socket.off("invite", setInvite);
        socket.off("friendActivity", setFriendActivity);
        socket.off("session_expired", refreshExpired);
        socket.disconnect();
      };
    }
  }, [id]);
  const connection: ConnectionState = connected
    ? rtt === null
      ? "connected"
      : rtt >= 300
        ? "weak"
        : "good"
    : online && canReconnect && !expired
      ? "reconnecting"
      : "offline";
  const current = session?.profile.id === id ? session : null;
  return {
    session: current,
    connected: Boolean(current && connected),
    connection,
    rtt,
    expired,
    transportLoadFailed,
    direct,
    directReceipts,
    directNotice,
    invite,
    setInvite,
    clockOffset,
    lobby,
    friendActivity,
    setFriendActivity,
  };
}

export function sendCommand(command: Command): Promise<Ack> {
  const socket = gameSocket;
  if (!socket?.connected)
    return Promise.resolve({ ok: false, error: "offline" });
  return new Promise((resolve) => {
    socket.timeout(5000).emit("command", command, (error, value) => {
      resolve(error ? { ok: false, error: "ack_timeout" } : value);
    });
  });
}

export type ServerConfiguration = {
  features?: { kelimeParty?: boolean; kelime?: boolean; cizgi?: boolean; publicProfiles?: boolean };
  beta?: { feedback: boolean };
  supabase?: { google?: boolean };
};
let configurationRequest: Promise<ServerConfiguration> | undefined;
export function serverConfiguration() {
  return (configurationRequest ??= fetch("/api/config")
    .then(async (response) => {
      if (!response.ok) throw Error("configuration");
      return response.json() as Promise<ServerConfiguration>;
    })
    .catch((error) => {
      configurationRequest = undefined;
      throw error;
    }));
}
