import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import express from "express";
import { Server } from "socket.io";
import Database from "better-sqlite3";
import "dotenv/config";

const app = express();
const server = createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const rooms = ["General", "Study", "Random"];
const databasePath =
  process.env.CHATPULSE_DB_PATH ||
  fileURLToPath(new URL("./chatpulse.db", import.meta.url));
const database = new Database(databasePath);
database.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room TEXT NOT NULL,
    name TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL
  )
`);
const insertMessage = database.prepare(
  "INSERT INTO messages (room, name, text, created_at) VALUES (?, ?, ?, ?)",
);
const loadMessages = database.prepare(
  "SELECT id, room, name, text, created_at AS timestamp FROM messages WHERE room = ? ORDER BY id DESC LIMIT ?",
);

app.use(express.static("public"));

app.get("/health", (req, res) => {
  res.status(200).json({ status: "Ok" });
});

function emitError(socket, message) {
  socket.emit("error message", message);
}

io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on("join", (name) => {
    if (typeof name !== "string" || !name.trim()) {
      socket.emit("chat error", "A nickname is required.");
      return;
    }

    if (socket.data.name) {
      return;
    }

    socket.data.name = name.trim();
  });

  socket.on("join room", async (room) => {
    if (!socket.data.name) {
      emitError(socket, "Join the chat before choosing a room.");
      return;
    }

    if (typeof room !== "string" || !rooms.includes(room)) {
      emitError(socket, "Choose a valid room.");
      return;
    }

    const previousRoom = socket.data.room;
    try {
      if (previousRoom) {
        await socket.leave(previousRoom);
      }
      await socket.join(room);
      socket.data.room = room;
    } catch (error) {
      console.error(`Unable to join room ${room}:`, error);
      emitError(socket, "Unable to join this room. Please try again.");
      return;
    }

    try {
      const history = loadMessages.all(room, 50).reverse();
      socket.emit("history", history);
    } catch (error) {
      console.error(`Unable to load message history for ${room}:`, error);
      emitError(socket, "Unable to load this room's message history.");
      return;
    }

    socket.to(room).emit("chat notice", {
      text: `${socket.data.name} joined`,
      timestamp: new Date().toISOString(),
    });
  });

  socket.on("chat message", (text, acknowledge) => {
    if (!socket.data.name) {
      const message = "Join the chat before sending a message.";
      emitError(socket, message);
      if (typeof acknowledge === "function") {
        acknowledge({ error: message });
      }
      return;
    }

    if (!rooms.includes(socket.data.room)) {
      const message = "Choose a room before sending a message.";
      emitError(socket, message);
      if (typeof acknowledge === "function") {
        acknowledge({ error: message });
      }
      return;
    }

    if (typeof text !== "string" || !text.trim() || text.trim().length > 500) {
      const message = "Messages must be between 1 and 500 characters.";
      emitError(socket, message);
      if (typeof acknowledge === "function") {
        acknowledge({ error: message });
      }
      return;
    }

    const trimmedText = text.trim();
    const timestamp = new Date().toISOString();
    const message = {
      room: socket.data.room,
      senderId: socket.id,
      name: socket.data.name,
      text: trimmedText,
      timestamp,
    };

    try {
      const result = insertMessage.run(
        message.room,
        message.name,
        message.text,
        timestamp,
      );
      message.id = result.lastInsertRowid;
    } catch (error) {
      console.error(`Unable to save message for ${message.room}:`, error);
      const errorMessage = "Unable to save your message. Please try again.";
      emitError(socket, errorMessage);
      if (typeof acknowledge === "function") {
        acknowledge({ error: errorMessage });
      }
      return;
    }

    io.to(message.room).emit("chat message", message);

    if (typeof acknowledge === "function") {
      acknowledge({ ok: true });
    }
  });

  socket.on("disconnect", () => {
    console.log(`User disconnected: ${socket.id}`);

    if (socket.data.name && socket.data.room) {
      socket.to(socket.data.room).emit("chat notice", {
        text: `${socket.data.name} left`,
        timestamp: new Date().toISOString(),
      });
    }
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
