import { Server } from 'socket.io';
import express from 'express';
import { createServer } from 'http';

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// In-memory rooms: Map<roomId, { code: string, users: Map<socketId, UserInfo> }>
const rooms = new Map();

const USER_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
  '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
];

function getRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, { code: '// Start coding here!\n', users: new Map() });
  }
  return rooms.get(roomId);
}

function getUserList(room) {
  return Array.from(room.users.values()).map(({ userId, username, color }) => ({
    userId,
    username,
    color,
  }));
}

function normalizeUsername(value) {
    if (typeof value !== "string") return "";
    return value.trim();
}

io.on("connection", (socket) => {
    console.log(`[connect] ${socket.id}`);

    // ── join-room ──────────────────────────────────────────────────────────────
    socket.on("join-room", ({ roomId, userId, username }) => {
        const normalizedUsername = normalizeUsername(username) || "Anonymous";
        const colorIndex = rooms.has(roomId)
            ? rooms.get(roomId).users.size % USER_COLORS.length
            : 0;
        const color = USER_COLORS[colorIndex % USER_COLORS.length];

        const room = getRoom(roomId);
        room.users.set(socket.id, {
            userId,
            username: normalizedUsername,
            color,
            socketId: socket.id,
        });

        socket.join(roomId);
        socket.data.roomId = roomId;
        socket.data.userId = userId;

        // Send current state to the joining client
        socket.emit("room-state", {
            code: room.code,
            users: getUserList(room),
        });

        // Notify everyone else
        socket.to(roomId).emit("user-joined", {
            userId,
            username: normalizedUsername,
            color,
            users: getUserList(room),
        });

        console.log(
            `[join] ${normalizedUsername} (${userId}) joined room ${roomId}`,
        );
    });

    // ── username-change ───────────────────────────────────────────────────────
    socket.on("username-change", ({ username }) => {
        const { roomId } = socket.data;
        if (!roomId) return;

        const room = rooms.get(roomId);
        if (!room) return;

        const user = room.users.get(socket.id);
        if (!user) return;

        const normalizedUsername = normalizeUsername(username);
        if (!normalizedUsername || normalizedUsername === user.username) return;

        user.username = normalizedUsername;
        room.users.set(socket.id, user);

        io.to(roomId).emit("username-updated", {
            userId: user.userId,
            username: normalizedUsername,
            users: getUserList(room),
        });

        console.log(
            `[rename] ${user.userId} -> ${normalizedUsername} in room ${roomId}`,
        );
    });

    // ── code-change ────────────────────────────────────────────────────────────
    socket.on("code-change", ({ roomId, code, eventId, originTimestamp }) => {
        const room = rooms.get(roomId);
        if (!room) return;
        room.code = code;

        // Broadcast to all OTHER clients — forward metrics metadata transparently
        socket.to(roomId).emit("code-update", {
            code,
            userId: socket.data.userId,
            eventId, // metrics: unique edit ID from the sender
            originTimestamp, // metrics: sender's wall-clock time at emit
        });
    });

    // ── cursor-change ──────────────────────────────────────────────────────────
    socket.on("cursor-change", ({ roomId, position }) => {
        const room = rooms.get(roomId);
        if (!room) return;
        const user = room.users.get(socket.id);
        if (!user) return;

        socket.to(roomId).emit("cursor-update", {
            userId: user.userId,
            username: user.username,
            color: user.color,
            position,
        });
    });

    // ── disconnect ─────────────────────────────────────────────────────────────
    socket.on("disconnect", () => {
        const { roomId, userId } = socket.data;
        if (!roomId) return;

        const room = rooms.get(roomId);
        if (!room) return;

        room.users.delete(socket.id);
        console.log(`[leave] ${userId} left room ${roomId}`);

        // Clean up empty rooms
        if (room.users.size === 0) {
            rooms.delete(roomId);
            console.log(`[cleanup] Room ${roomId} deleted (empty)`);
        } else {
            io.to(roomId).emit("user-left", {
                userId,
                users: getUserList(room),
            });
        }
    });
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`🚀 Collaborative Editor Server running on http://localhost:${PORT}`);
});
