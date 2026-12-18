# ChatPulse

A simple chat app for viewing and sending messages.

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set `PORT` to use a different port.

## API

- `GET /api/messages` returns `{ "messages": [...] }`.
- `POST /api/messages` accepts `{ "name": "...", "text": "..." }` and creates a timestamped message.
