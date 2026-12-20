# ChatPulse

A simple chat app for viewing and sending messages.

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set `PORT` to use a different port.

## Real-time chat

ChatPulse uses Socket.IO to send messages and presence notices instantly to connected users. Messages are stored in memory, so new users receive the current message history, but the history is cleared when the server restarts.

The browser sends a `join` event with the user's nickname, then sends messages with `chat message`. The server responds with `history` for the newly joined user and broadcasts `chat message` and `chat notice` events to connected users.
