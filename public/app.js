const messagesList = document.querySelector("#messages");
const messageForm = document.querySelector("#message-form");
const statusMessage = document.querySelector("#form-status");

async function loadMessages() {
  const response = await fetch("/api/messages");
  if (!response.ok) {
    throw new Error("Unable to load messages.");
  }

  const { messages } = await response.json();
  messagesList.replaceChildren();

  for (const message of messages) {
    const item = document.createElement("li");
    const heading = document.createElement("div");
    const name = document.createElement("strong");
    const timestamp = document.createElement("time");
    const text = document.createElement("p");

    name.textContent = message.name;
    timestamp.dateTime = message.timestamp;
    timestamp.textContent = new Date(message.timestamp).toLocaleString();
    text.textContent = message.text;
    heading.append(name, timestamp);
    item.append(heading, text);
    messagesList.append(item);
  }
}

messageForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusMessage.textContent = "";

  const formData = new FormData(messageForm);
  const message = {
    name: formData.get("name"),
    text: formData.get("text"),
  };

  try {
    const response = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      throw new Error("Unable to send message.");
    }

    messageForm.elements.text.value = "";
    await loadMessages();
    statusMessage.textContent = "Message sent.";
  } catch (error) {
    statusMessage.textContent = error.message;
  }
});

loadMessages().catch((error) => {
  statusMessage.textContent = error.message;
});