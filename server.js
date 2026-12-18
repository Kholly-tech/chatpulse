import express from "express";
import "dotenv/config";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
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

app.get("/api/messages", (req, res) => {
  res.status(200).json({ messages });
});

app.post("/api/messages", (req, res) => {
  const { name, text } = req.body;

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof text !== "string" ||
    !text.trim()
  ) {
    return res.status(400).json({ error: "Name and text are required." });
  }

  const message = {
    name: name.trim(),
    text: text.trim(),
    timestamp: new Date().toISOString(),
  };
  messages.push(message);

  return res.status(201).json({ message });
});

app.get("/health", (req, res) => {
  res.status(200).json({ status: "Ok" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
