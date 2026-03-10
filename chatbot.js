// ─────────────────────────────────────────
//  Nova AI Chatbot · chatbot.js
//  Uses Anthropic Claude API via fetch
// ─────────────────────────────────────────

const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL   = "claude-sonnet-4-20250514";

// ── State ────────────────────────────────
let conversationHistory = [];
let isLoading = false;
let chatSessions = [];
let currentSessionId = null;

// ── DOM refs ─────────────────────────────
const chatMessages   = document.getElementById("chatMessages");
const userInput      = document.getElementById("userInput");
const sendBtn        = document.getElementById("sendBtn");
const welcomeScreen  = document.getElementById("welcomeScreen");
const chatHistoryEl  = document.getElementById("chatHistory");
const newChatBtn     = document.getElementById("newChatBtn");

// ── Init ─────────────────────────────────
newChatBtn.addEventListener("click", startNewChat);

userInput.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = Math.min(userInput.scrollHeight, 180) + "px";
});

// ── Keyboard ─────────────────────────────
function handleKeyDown(e) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

// ── Use suggestion chip ───────────────────
function usePrompt(text) {
  userInput.value = text;
  userInput.dispatchEvent(new Event("input"));
  sendMessage();
}

// ── Send Message ─────────────────────────
async function sendMessage() {
  const text = userInput.value.trim();
  if (!text || isLoading) return;

  // Hide welcome screen
  if (welcomeScreen) welcomeScreen.remove();

  // Create session if first message
  if (!currentSessionId) {
    currentSessionId = Date.now();
    addToHistory(currentSessionId, text);
  }

  // Append user bubble
  appendMessage("user", text);
  conversationHistory.push({ role: "user", content: text });

  // Clear input
  userInput.value = "";
  userInput.style.height = "auto";

  // Show typing indicator
  const typingId = showTyping();
  setLoading(true);

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": window.ANTHROPIC_API_KEY || "",
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1024,
        system: `You are Nova, a helpful and friendly AI assistant. 
You are concise, clear, and thoughtful. 
When writing code, use proper markdown code blocks with the language specified.
Today's date: ${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}.`,
        messages: conversationHistory,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const assistantText = data.content?.[0]?.text ?? "Sorry, I couldn't generate a response.";

    removeTyping(typingId);
    appendMessage("ai", assistantText);
    conversationHistory.push({ role: "assistant", content: assistantText });

  } catch (error) {
    removeTyping(typingId);
    const msg = error.message.includes("401")
      ? "⚠️ Invalid API key. Please set your Anthropic API key in <code>src/components/chatbot.js</code>."
      : `⚠️ Error: ${error.message}`;
    appendMessage("ai", msg, true);
    console.error("API error:", error);
  }

  setLoading(false);
}

// ── Append message bubble ─────────────────
function appendMessage(role, text, isError = false) {
  const wrapper = document.createElement("div");
  wrapper.classList.add("message", role);

  const avatar = document.createElement("div");
  avatar.classList.add("avatar");
  avatar.textContent = role === "ai" ? "◈" : "U";

  const bubble = document.createElement("div");
  bubble.classList.add("bubble");
  if (isError) bubble.style.color = "#ff7070";

  // Parse markdown-ish content (code blocks + inline code)
  bubble.innerHTML = formatMessage(text);

  wrapper.appendChild(avatar);
  wrapper.appendChild(bubble);
  chatMessages.appendChild(wrapper);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ── Format message (basic markdown) ───────
function formatMessage(text) {
  // Escape HTML first
  let escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Fenced code blocks: ```lang\n...\n```
  escaped = escaped.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    return `<pre><code class="language-${lang}">${code.trim()}</code></pre>`;
  });

  // Inline code: `...`
  escaped = escaped.replace(/`([^`]+)`/g, "<code>$1</code>");

  // Bold: **...**
  escaped = escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

  // Italic: *...*
  escaped = escaped.replace(/\*(.+?)\*/g, "<em>$1</em>");

  // Newlines to <br>
  escaped = escaped.replace(/\n/g, "<br>");

  return escaped;
}

// ── Typing indicator ──────────────────────
function showTyping() {
  const id = "typing-" + Date.now();
  const wrapper = document.createElement("div");
  wrapper.classList.add("message", "ai");
  wrapper.id = id;

  const avatar = document.createElement("div");
  avatar.classList.add("avatar");
  avatar.textContent = "◈";

  const bubble = document.createElement("div");
  bubble.classList.add("bubble");
  bubble.innerHTML = `<div class="typing-indicator"><span></span><span></span><span></span></div>`;

  wrapper.appendChild(avatar);
  wrapper.appendChild(bubble);
  chatMessages.appendChild(wrapper);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return id;
}

function removeTyping(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

// ── Loading state ─────────────────────────
function setLoading(state) {
  isLoading = state;
  sendBtn.disabled = state;
  userInput.disabled = state;
}

// ── New Chat ──────────────────────────────
function startNewChat() {
  conversationHistory = [];
  currentSessionId = null;
  chatMessages.innerHTML = "";

  const welcome = document.createElement("div");
  welcome.id = "welcomeScreen";
  welcome.className = "welcome-screen";
  welcome.innerHTML = `
    <div class="welcome-icon">◈</div>
    <h1>Hello, I'm Nova</h1>
    <p>Your AI-powered assistant. Ask me anything.</p>
    <div class="suggestions">
      <button class="suggestion-chip" onclick="usePrompt('Explain quantum computing in simple terms')">Explain quantum computing</button>
      <button class="suggestion-chip" onclick="usePrompt('Write a Python function to sort a list')">Write Python code</button>
      <button class="suggestion-chip" onclick="usePrompt('Give me 5 productivity tips')">Productivity tips</button>
      <button class="suggestion-chip" onclick="usePrompt('What are the latest trends in AI?')">AI trends</button>
    </div>`;
  chatMessages.appendChild(welcome);
  userInput.focus();
}

// ── Chat History ──────────────────────────
function addToHistory(id, firstMessage) {
  const label = firstMessage.length > 30 ? firstMessage.slice(0, 30) + "…" : firstMessage;
  chatSessions.unshift({ id, label });

  // Remove "active" from previous
  document.querySelectorAll(".history-item").forEach(el => el.classList.remove("active"));

  const item = document.createElement("div");
  item.classList.add("history-item", "active");
  item.textContent = label;
  item.dataset.id = id;
  item.onclick = () => {
    document.querySelectorAll(".history-item").forEach(el => el.classList.remove("active"));
    item.classList.add("active");
  };

  const label_el = chatHistoryEl.querySelector(".history-label");
  label_el.insertAdjacentElement("afterend", item);
}
