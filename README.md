# ChatPulse

A simple chat app for viewing and sending messages.

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set `PORT` to use a different port.

## Real-time chat

ChatPulse uses Socket.IO rooms to keep conversations separate. Choose General, Study, or Random to switch rooms. Each room displays its 50 most recent messages, and new messages are stored in `chatpulse.db` with SQLite so history survives server restarts. Database files are ignored by Git.

The browser sends a `join` event with the user's nickname, then a `join room` event for the selected room. The server responds with `history` for that room and sends `chat message` and `chat notice` events only to members of the room. Messages must contain 1-500 non-whitespace characters. Invalid events and database errors are reported to the sender with `error message`.
