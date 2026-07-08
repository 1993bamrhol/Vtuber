const overlayShell = document.querySelector("#overlayShell");
const avatarStage = document.querySelector("#avatarStage");
const reactionCard = document.querySelector("#reactionCard");
const reactionSource = document.querySelector("#reactionSource");
const reactionText = document.querySelector("#reactionText");
const debugBar = document.querySelector("#debugBar");
const streamerStatus = document.querySelector("#streamerStatus");
const moodStatus = document.querySelector("#moodStatus");

const state = {
  ...GagoCore.loadSettings(),
  streamerStatus: "disconnected",
  lastMessage: "Gago جاهز للتفاعل.",
};

let hideTimer;
let speakingTimer;
const pendingReplies = new Map();

const debugMode = new URLSearchParams(window.location.search).has("debug");
overlayShell.classList.toggle("debug", debugMode);

const bus = GagoCore.createBus((message) => {
  if (message.source === "overlay") return;
  handleControlCommand(message.command, message.payload || {});
});

const streamerClient = GagoCore.createStreamerClient({
  onStatus(status, detail) {
    state.streamerStatus = status;
    streamerStatus.textContent = detail ? `Streamer.bot ${status} - ${detail}` : `Streamer.bot ${status}`;
    debugBar.className = `debug-bar ${status}`;
    publishStatus();
  },
  onEvent(payload) {
    handleStreamerPayload(payload);
  },
});

function publishStatus() {
  bus.post(
    "overlay-status",
    {
      streamerStatus: state.streamerStatus,
      mood: state.mood,
      voiceEnabled: state.voiceEnabled,
      voiceURI: state.voiceURI,
      voiceLang: state.voiceLang,
      autoReply: state.autoReply,
      aiEnabled: state.aiEnabled,
      approvalRequired: state.approvalRequired,
      showBubble: state.showBubble,
      showAvatar: state.showAvatar,
      audience: state.audience,
      energy: state.energy,
      trust: state.trust,
      lastMessage: state.lastMessage,
    },
    "overlay",
  );
}

function saveOverlaySettings() {
  GagoCore.saveSettings({
    mood: state.mood,
    voiceEnabled: state.voiceEnabled,
    voiceURI: state.voiceURI,
    voiceLang: state.voiceLang,
    autoReply: state.autoReply,
    aiEnabled: state.aiEnabled,
    approvalRequired: state.approvalRequired,
    showBubble: state.showBubble,
    showAvatar: state.showAvatar,
    audience: state.audience,
    energy: state.energy,
    trust: state.trust,
  });
}

function renderState() {
  const mood = GagoCore.moods[state.mood] || GagoCore.moods.confident;
  moodStatus.textContent = mood.label;
  avatarStage.classList.toggle("hidden", !state.showAvatar);
  reactionCard.classList.toggle("hidden", !state.showBubble);
  saveOverlaySettings();
  publishStatus();
}

function showBubble(source, text, keepVisible = false) {
  if (!state.showBubble) return;

  window.clearTimeout(hideTimer);
  reactionSource.textContent = source;
  reactionText.textContent = text;
  state.lastMessage = text;
  reactionCard.classList.remove("hidden");

  if (!keepVisible) {
    hideTimer = window.setTimeout(() => {
      if (state.showBubble) reactionCard.classList.add("hidden");
    }, 9500);
  }

  publishStatus();
}

function setSpeaking(isSpeaking) {
  avatarStage.classList.toggle("speaking", isSpeaking);
}

function speak(text) {
  if (!state.voiceEnabled || !("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = GagoCore.findPreferredSaudiVoice(window.speechSynthesis.getVoices(), state.voiceURI);
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang || state.voiceLang || "ar-SA";
  utterance.rate = state.mood === "hype" ? 1.08 : state.mood === "calm" ? 0.9 : 0.98;
  utterance.pitch = state.mood === "challenge" ? 0.88 : 0.95;
  window.speechSynthesis.speak(utterance);
}

function updateStats(input) {
  state.audience += Math.floor(Math.random() * 9) + 2;
  state.energy = GagoCore.clamp(state.energy + Math.floor(Math.random() * 4), 35, 100);
  state.trust = GagoCore.clamp(state.trust + (GagoCore.detectTopic(input) ? 1 : 0), 55, 100);
}

function deliverReply(reply, responsePrompt) {
  const delay = GagoCore.clamp(360 + responsePrompt.length * 8, 480, 1100);

  setSpeaking(true);

  window.setTimeout(() => {
    showBubble("Gago", reply, true);
    speak(reply);
    updateStats(responsePrompt);
    publishStatus();
  }, delay);

  window.clearTimeout(speakingTimer);
  speakingTimer = window.setTimeout(() => setSpeaking(false), delay + 1500);
}

function getLocalReply(responsePrompt, directReply = "") {
  return directReply || GagoCore.buildReply(responsePrompt, state.mood);
}

async function requestSmartReply(responsePrompt, meta = {}) {
  const response = await fetch("/api/gago/reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: responsePrompt,
      mood: state.mood,
      author: meta.author || "",
      platform: meta.platform || "",
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.reply) {
    throw new Error(payload.error || `HTTP ${response.status}`);
  }
  return payload.reply;
}

function sendReplyProposal({ displayText, source, responsePrompt, reply, engine }) {
  const proposalId = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  pendingReplies.set(proposalId, {
    displayText,
    source,
    responsePrompt,
    reply,
    engine,
  });
  bus.post(
    "reply-proposal",
    {
      proposalId,
      displayText,
      source,
      responsePrompt,
      reply,
      engine,
      mood: state.mood,
    },
    "overlay",
  );
  showBubble("Gago", "جهزت رد، بانتظار موافقة المشغل.", true);
}

async function respondTo(displayText, source = "Gago", responsePrompt = displayText, directReply = "", meta = {}) {
  if (!state.autoReply) {
    showBubble(source, displayText);
    return;
  }

  showBubble(source, displayText);

  if (directReply) {
    deliverReply(directReply, responsePrompt);
    return;
  }

  if (!state.aiEnabled) {
    const reply = getLocalReply(responsePrompt);
    if (state.approvalRequired) {
      sendReplyProposal({ displayText, source, responsePrompt, reply, engine: "local" });
      return;
    }
    deliverReply(reply, responsePrompt);
    return;
  }

  showBubble("Gago", "أفكر في رد مناسب...", true);

  try {
    const reply = await requestSmartReply(responsePrompt, meta);
    if (state.approvalRequired) {
      sendReplyProposal({ displayText, source, responsePrompt, reply, engine: "openai" });
      return;
    }
    deliverReply(reply, responsePrompt);
  } catch (error) {
    const reply = getLocalReply(responsePrompt);
    bus.post("ai-status", { ok: false, error: error.message }, "overlay");
    if (state.approvalRequired) {
      sendReplyProposal({ displayText, source, responsePrompt, reply, engine: "local-fallback" });
      return;
    }
    deliverReply(reply, responsePrompt);
  }
}

function handleAudienceMessage(text, meta = {}) {
  const clean = GagoCore.normalizeMessage(text);
  if (!clean) return;

  const command = GagoCore.resolveChatCommand(clean);
  if (command?.mood) {
    state.mood = command.mood;
    renderState();
  }

  const author = meta.author ? `${meta.platform || "الجمهور"} - ${meta.author}` : "الجمهور";
  respondTo(clean, author, meta.responsePrompt || command?.prompt || clean, command?.reply || "", meta);
}

function handleStreamerPayload(payload) {
  if (!payload?.event) return;

  if (GagoCore.isChatEvent(payload)) {
    const message = GagoCore.extractStreamerMessage(payload);
    if (message.text) {
      handleAudienceMessage(message.text, {
        author: message.author,
        platform: message.platform,
      });
    }
    return;
  }

  const signal = GagoCore.buildSignalMessage(payload);
  if (signal) {
    handleAudienceMessage(signal.display, {
      author: "إشارة بث",
      platform: payload.event.source,
      responsePrompt: signal.prompt,
    });
  }
}

function handleControlCommand(command, payload) {
  if (command === "set-mood") {
    state.mood = payload.mood || "confident";
    renderState();
    return;
  }

  if (command === "set-setting") {
    Object.assign(state, payload);
    renderState();
    return;
  }

  if (command === "approve-reply") {
    const pending = pendingReplies.get(payload.proposalId);
    const reply = GagoCore.normalizeMessage(payload.reply || pending?.reply);
    if (!reply) return;
    pendingReplies.delete(payload.proposalId);
    deliverReply(reply, pending?.responsePrompt || reply);
    return;
  }

  if (command === "reject-reply") {
    pendingReplies.delete(payload.proposalId);
    showBubble("Gago", "تم تجاهل الرد المقترح.", false);
    return;
  }

  if (command === "audience-message") {
    handleAudienceMessage(payload.text, {
      author: payload.author || "اختبار",
      platform: payload.platform || "لوحة التحكم",
      responsePrompt: payload.responsePrompt,
    });
    return;
  }

  if (command === "say") {
    const line = GagoCore.normalizeMessage(payload.text);
    if (!line) return;
    setSpeaking(true);
    showBubble("Gago", line, true);
    speak(line);
    window.clearTimeout(speakingTimer);
    speakingTimer = window.setTimeout(() => setSpeaking(false), 1800);
    return;
  }

  if (command === "clear") {
    reactionCard.classList.add("hidden");
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    return;
  }

  if (command === "stats") {
    state.audience = Number(payload.audience ?? state.audience);
    state.energy = Number(payload.energy ?? state.energy);
    state.trust = Number(payload.trust ?? state.trust);
    renderState();
    return;
  }

  if (command === "reconnect-streamer") {
    streamerClient.connect();
  }
}

renderState();
showBubble("Gago", "Gago جاهز للتفاعل.", true);
streamerClient.connect();
window.setInterval(publishStatus, 2000);
