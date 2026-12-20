import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io";
import "dotenv/config";

const app = express();
const server = createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

app.use(express.static("public"));

let messages = [
  { name: "ChatPulse", text: "Hello", timestamp: new Date().toISOString() },
  { name: "ChatPulse", text: "Hi", timestamp: new Date().toISOString() },
  {
    name: "ChatPulse",
    text: "How are you doing?",
    timestamp: new Date().toISOString(),
  },
  {
    name: "ChatPulse",
    text: "How was your day?",
    timestamp: new Date().toISOString(),
  },
  {
    name: "ChatPulse",
    text: "Enjoy your weekend.",
    timestamp: new Date().toISOString(),
  },
];

app.get("/health", (req, res) => {
  res.status(200).json({ status: "Ok" });
});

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
    socket.emit("history", messages);
    socket.broadcast.emit("chat notice", {
      text: `${socket.data.name} joined`,
      timestamp: new Date().toISOString(),
    });
  });

  socket.on("chat message", (text, acknowledge) => {
    if (!socket.data.name) {
      if (typeof acknowledge === "function") {
        acknowledge({ error: "Join the chat before sending a message." });
      } else {
        socket.emit("chat error", "Join the chat before sending a message.");
      }
      return;
    }

    if (typeof text !== "string" || !text.trim()) {
      if (typeof acknowledge === "function") {
        acknowledge({ error: "A message is required." });
      } else {
        socket.emit("chat error", "A message is required.");
      }
      return;
    }

    const message = {
      senderId: socket.id,
      name: socket.data.name,
      text: text.trim(),
      timestamp: new Date().toISOString(),
    };
    messages.push(message);
    io.emit("chat message", message);

    if (typeof acknowledge === "function") {
      acknowledge({ ok: true });
    }
  });

  socket.on("disconnect", () => {
    console.log(`User disconnected: ${socket.id}`);

    if (socket.data.name) {
      socket.broadcast.emit("chat notice", {
        text: `${socket.data.name} left`,
        timestamp: new Date().toISOString(),
      });
    }
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
