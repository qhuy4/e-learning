import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

export interface RealtimeNotificationPayload {
  id: string;
  type: string;
  title: string | null;
  body: string | null;
  data: Record<string, unknown> | null;
  actionUrl: string | null;
  entityType: string | null;
  entityId: number | null;
  createdAt: string;
  isRead: boolean;
}

interface UseSocketOptions {
  /** access token (JWT) */
  token: string | null | undefined;
  /** base URL of API (http://localhost:3001) */
  baseUrl: string;
  /** callback khi server push notification mới */
  onNotification?: (payload: RealtimeNotificationPayload) => void;
}

export function useNotificationSocket({
  token,
  baseUrl,
  onNotification,
}: UseSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const cbRef = useRef(onNotification);
  cbRef.current = onNotification;

  useEffect(() => {
    if (!token || !baseUrl) {
      console.log("[socket] skip connect (no token or baseUrl)", { token: !!token, baseUrl });
      return;
    }

    const wsUrl = baseUrl.replace(/^http/, "ws");
    console.log("[socket] connecting to", wsUrl);
    const socket = io(wsUrl, {
      path: "/ws",
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionDelay: 1500,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("[socket] connected", socket.id);
      setConnected(true);
    });
    socket.on("disconnect", (reason) => {
      console.log("[socket] disconnected:", reason);
      setConnected(false);
    });
    socket.on("connect_error", (err) => {
      console.log("[socket] connect_error:", err.message);
      setConnected(false);
    });
    socket.on("connected", (data) => {
      console.log("[socket] handshake OK:", data);
    });
    socket.on("error", (err) => {
      console.log("[socket] server error:", err);
    });
    socket.on("notification.created", (payload: RealtimeNotificationPayload) => {
      console.log("[socket] notification.created:", payload);
      cbRef.current?.(payload);
    });

    return () => {
      socket.offAny?.();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, baseUrl]);

  return { socket: socketRef.current, connected };
}
