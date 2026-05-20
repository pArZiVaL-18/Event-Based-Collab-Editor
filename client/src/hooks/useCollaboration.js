import { useState, useEffect, useRef, useCallback } from 'react';
import socket from '../socket';

/**
 * Generates a random adjective-noun style username.
 */
function generateUsername() {
  const adjectives = ['Swift', 'Bold', 'Clever', 'Bright', 'Sharp', 'Quick', 'Keen', 'Calm'];
  const nouns = ['Falcon', 'Panda', 'Tiger', 'Otter', 'Eagle', 'Whale', 'Lynx', 'Fox'];
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]}${nouns[Math.floor(Math.random() * nouns.length)]}`;
}

/**
 * Derives a stable room ID from the URL hash, or creates one.
 */
function getRoomId() {
  if (window.location.hash) {
    return window.location.hash.slice(1);
  }
  const id = Math.random().toString(36).slice(2, 8).toUpperCase();
  window.location.hash = id;
  return id;
}

/**
 * Custom hook encapsulating all collaboration logic.
 * @returns {{ code, onCodeChange, remoteCursors, users, roomId, username, userId, isConnected }}
 */
export function useCollaboration() {
  const [roomId] = useState(getRoomId);
  const [userId] = useState(
      () => `user_${Math.random().toString(36).slice(2, 8)}`,
  );
  const [username, setUsername] = useState(() => generateUsername());
  const usernameRef = useRef(username);

  const [code, setCode] = useState("// Waiting for room state...\n");
  const [isConnected, setIsConnected] = useState(false);
  const [users, setUsers] = useState([]);
  const [remoteCursors, setRemoteCursors] = useState({}); // { userId: { position, username, color } }

  // Track whether the last code change came from a remote peer (to avoid echo-back)
  const suppressEmit = useRef(false);

  useEffect(() => {
      usernameRef.current = username;
  }, [username]);

  useEffect(() => {
      // ── Connection events ──────────────────────────────────────────────────
      const onConnect = () => {
          setIsConnected(true);
          socket.emit("join-room", {
              roomId,
              userId,
              username: usernameRef.current,
          });
      };
      const onDisconnect = () => setIsConnected(false);

      // ── Room bootstrap ─────────────────────────────────────────────────────
      const onRoomState = ({ code: initialCode, users: initialUsers }) => {
          suppressEmit.current = true;
          setCode(initialCode);
          setUsers(initialUsers);
          suppressEmit.current = false;
      };

      // ── Incoming code update from a peer ───────────────────────────────────
      const onCodeUpdate = ({ code: newCode }) => {
          suppressEmit.current = true;
          setCode(newCode);
          suppressEmit.current = false;
      };

      // ── Cursor updates from peers ──────────────────────────────────────────
      const onCursorUpdate = ({
          userId: peerId,
          username: peerName,
          color,
          position,
      }) => {
          setRemoteCursors((prev) => ({
              ...prev,
              [peerId]: { position, username: peerName, color },
          }));
      };

      // ── User presence events ───────────────────────────────────────────────
      const onUserJoined = ({ users: updatedUsers }) => setUsers(updatedUsers);
      const onUsernameUpdated = ({
          userId: updatedUserId,
          username: updatedUsername,
          users: updatedUsers,
      }) => {
          setUsers(updatedUsers);
          setRemoteCursors((prev) => {
              const peerCursor = prev[updatedUserId];
              if (!peerCursor) return prev;
              return {
                  ...prev,
                  [updatedUserId]: { ...peerCursor, username: updatedUsername },
              };
          });
      };
      const onUserLeft = ({ userId: leftId, users: updatedUsers }) => {
          setUsers(updatedUsers);
          setRemoteCursors((prev) => {
              const next = { ...prev };
              delete next[leftId];
              return next;
          });
      };

      socket.on("connect", onConnect);
      socket.on("disconnect", onDisconnect);
      socket.on("room-state", onRoomState);
      socket.on("code-update", onCodeUpdate);
      socket.on("cursor-update", onCursorUpdate);
      socket.on("user-joined", onUserJoined);
      socket.on("username-updated", onUsernameUpdated);
      socket.on("user-left", onUserLeft);

      // If already connected (e.g. hot-reload), join immediately
      if (socket.connected) onConnect();

      return () => {
          socket.off("connect", onConnect);
          socket.off("disconnect", onDisconnect);
          socket.off("room-state", onRoomState);
          socket.off("code-update", onCodeUpdate);
          socket.off("cursor-update", onCursorUpdate);
          socket.off("user-joined", onUserJoined);
          socket.off("username-updated", onUsernameUpdated);
          socket.off("user-left", onUserLeft);
      };
  }, [roomId, userId]);

  /** Called by Monaco's onChange — emits to server if change is local */
  const onCodeChange = useCallback(
      (newCode) => {
          setCode(newCode ?? "");
          if (!suppressEmit.current) {
              socket.emit("code-change", { roomId, code: newCode ?? "" });
          }
      },
      [roomId],
  );

  /** Called on cursor/selection change in Monaco */
  const onCursorChange = useCallback(
      (position) => {
          socket.emit("cursor-change", { roomId, position });
      },
      [roomId],
  );

  /** Called when user commits a name change from the UI */
  const onUsernameChange = useCallback(
      (nextUsername) => {
          const normalized = (nextUsername ?? "").trim();
          if (!normalized || normalized === username) {
              return false;
          }

          setUsername(normalized);
          socket.emit("username-change", { roomId, username: normalized });
          return true;
      },
      [roomId, username],
  );

  return {
      code,
      onCodeChange,
      onCursorChange,
      onUsernameChange,
      remoteCursors,
      users,
      roomId,
      username,
      userId,
      isConnected,
  };
}
