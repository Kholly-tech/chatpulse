import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { io } from "socket.io-client";
import { test } from "node:test";

const projectDirectory = new URL("..", import.meta.url);

async function getAvailablePort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  return port;
}

function waitForEvent(socket, event, timeout = 2000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, onEvent);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeout);

    function onEvent(...args) {
      clearTimeout(timer);
      resolve(args);
    }

    socket.once(event, onEvent);
  });
}

async function waitForNoEvent(socket, event, timeout = 150) {
  const eventPromise = waitForEvent(socket, event, timeout).then(
    () => true,
    () => false,
  );
  assert.equal(await eventPromise, false, `Unexpected ${event} event`);
}

async function startServer(port, databasePath) {
  const serverProcess = spawn(globalThis.process.execPath, ["server.js"], {
    cwd: projectDirectory,
    env: { ...globalThis.process.env, PORT: String(port), CHATPULSE_DB_PATH: databasePath },
    stdio: "ignore",
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 5000;

  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) {
      throw new Error(`Chat server exited with code ${serverProcess.exitCode}`);
    }
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) {
        return serverProcess;
      }
    } catch {
      await delay(50);
    }
  }

  serverProcess.kill();
  throw new Error("Chat server did not start");
}

async function stopServer(serverProcess) {
  if (serverProcess.exitCode !== null) {
    return;
  }
  const exited = once(serverProcess, "exit");
  serverProcess.kill();
  await exited;
}

async function connectClient(port, name, room) {
  const socket = io(`http://127.0.0.1:${port}`, { reconnection: false, timeout: 2000 });
  await waitForEvent(socket, "connect");
  const historyPromise = waitForEvent(socket, "history");
  socket.emit("join", name);
  socket.emit("join room", room);
  const [history] = await historyPromise;
  return { socket, history };
}

function sendMessage(socket, text) {
  return new Promise((resolve) => socket.emit("chat message", text, resolve));
}

test("rooms isolate messages, validate input, load history, and persist across restarts", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "chatpulse-"));
  const databasePath = join(directory, "test.db");
  const port = await getAvailablePort();
  let server;
  const clients = [];

  t.after(async () => {
    clients.forEach((client) => client.disconnect());
    if (server) {
      await stopServer(server);
    }
    await rm(directory, { recursive: true, force: true });
  });

  server = await startServer(port, databasePath);
  const generalA = await connectClient(port, "Alex", "General");
  const generalB = await connectClient(port, "Blair", "General");
  const study = await connectClient(port, "Casey", "Study");
  clients.push(generalA.socket, generalB.socket, study.socket);

  const invalidRoomError = waitForEvent(generalA.socket, "error message");
  generalA.socket.emit("join room", "not-a-room");
  assert.match((await invalidRoomError)[0], /valid room/);

  const generalMessage = waitForEvent(generalB.socket, "chat message");
  assert.deepEqual(await sendMessage(generalA.socket, "Hello General"), { ok: true });
  assert.equal((await generalMessage)[0].text, "Hello General");
  await waitForNoEvent(study.socket, "chat message");

  const studyMessage = waitForEvent(study.socket, "chat message");
  await sendMessage(study.socket, "Study notes");
  assert.equal((await studyMessage)[0].room, "Study");

  const switchedHistory = waitForEvent(generalB.socket, "history");
  generalB.socket.emit("join room", "Study");
  const [history] = await switchedHistory;
  assert.deepEqual(history.map((message) => message.text), ["Study notes"]);

  const invalidSenderError = waitForEvent(generalA.socket, "error message");
  const emptyResponse = await sendMessage(generalA.socket, "   ");
  assert.match((await invalidSenderError)[0], /1 and 500/);
  assert.ok(emptyResponse.error);
  await waitForNoEvent(generalB.socket, "error message");

  const longTextError = waitForEvent(generalA.socket, "error message");
  const longResponse = await sendMessage(generalA.socket, "x".repeat(501));
  assert.match((await longTextError)[0], /1 and 500/);
  assert.ok(longResponse.error);

  const randomSender = await connectClient(port, "Dylan", "Random");
  clients.push(randomSender.socket);
  for (let index = 1; index <= 51; index += 1) {
    assert.deepEqual(await sendMessage(randomSender.socket, `Random ${index}`), { ok: true });
  }
  const randomReader = await connectClient(port, "Elliot", "Random");
  clients.push(randomReader.socket);
  assert.equal(randomReader.history.length, 50);
  assert.equal(randomReader.history[0].text, "Random 2");
  assert.equal(randomReader.history[49].text, "Random 51");

  generalA.socket.disconnect();
  generalB.socket.disconnect();
  study.socket.disconnect();
  randomSender.socket.disconnect();
  randomReader.socket.disconnect();
  clients.length = 0;
  await stopServer(server);

  server = await startServer(port, databasePath);
  const afterRestart = await connectClient(port, "Drew", "General");
  clients.push(afterRestart.socket);
  assert.deepEqual(afterRestart.history.map((message) => message.text), ["Hello General"]);
});
