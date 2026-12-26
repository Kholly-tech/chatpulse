const messagesList = document.querySelector("#messages");
const messageForm = document.querySelector("#message-form");
const statusMessage = document.querySelector("#form-status");
const roomPicker = document.querySelector("#room");
const currentRoom = document.querySelector("#current-room");

const enteredName = window.prompt("What nickname would you like to use?")?.trim();
const name = enteredName || "Anonymous";
const socket = io();

if (!enteredName) {
  statusMessage.textContent = "No nickname provided; you joined as Anonymous.";
}

function addMessage(message) {
  const item = document.createElement("li");
  if (message.senderId === socket.id) {
    item.classList.add("message--own");
  }
  const heading = document.createElement("div");
  const sender = document.createElement("strong");
  const timestamp = document.createElement("time");
  const text = document.createElement("p");

  sender.textContent = message.name;
  timestamp.dateTime = message.timestamp;
  timestamp.textContent = new Date(message.timestamp).toLocaleString();
  text.textContent = message.text;
  heading.append(sender, timestamp);
  item.append(heading, text);
  messagesList.append(item);
}

function addNotice(notice) {
  const item = document.createElement("li");
  item.className = "message-notice";
  item.textContent = notice.text;
  messagesList.append(item);
}

socket.on("connect", () => {
  socket.emit("join", name);
  socket.emit("join room", roomPicker.value);
});

socket.on("history", (messages) => {
  messagesList.replaceChildren();
  messages.forEach(addMessage);
});

socket.on("chat message", addMessage);
socket.on("chat notice", addNotice);
socket.on("error message", (error) => {
  statusMessage.textContent = error;
});
socket.on("chat error", (error) => {
  statusMessage.textContent = error;
});
socket.on("connect_error", (error) => {
  statusMessage.textContent = `Unable to connect to chat: ${error.message}`;
});
socket.on("disconnect", () => {
  statusMessage.textContent = "Disconnected from chat. Reconnecting…";
});

roomPicker.addEventListener("change", () => {
  if (!socket.connected) {
    statusMessage.textContent = "Not connected to chat. Please wait and try again.";
    return;
  }

  currentRoom.textContent = roomPicker.value;
  messagesList.replaceChildren();
  statusMessage.textContent = "";
  socket.emit("join room", roomPicker.value);
});

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  statusMessage.textContent = "";

  if (!socket.connected) {
    statusMessage.textContent = "Not connected to chat. Please wait and try again.";
    return;
  }

  const text = new FormData(messageForm).get("text");
  socket.emit("chat message", text, (response) => {
    if (response.error) {
      statusMessage.textContent = response.error;
      return;
    }

    messageForm.elements.text.value = "";
    statusMessage.textContent = "Message sent.";
  });
});