const overlayStatus = document.querySelector("#overlayStatus");
const streamerStatus = document.querySelector("#streamerStatus");
const currentMood = document.querySelector("#currentMood");
const lastMessage = document.querySelector("#lastMessage");
const moodButtons = document.querySelector("#moodButtons");
const quickActions = document.querySelector("#quickActions");
const voiceToggle = document.querySelector("#voiceToggle");
const voiceSelect = document.querySelector("#voiceSelect");
const autoReplyToggle = document.querySelector("#autoReplyToggle");
const aiToggle = document.querySelector("#aiToggle");
const approvalToggle = document.querySelector("#approvalToggle");
const bubbleToggle = document.querySelector("#bubbleToggle");
const avatarToggle = document.querySelector("#avatarToggle");
const audienceForm = document.querySelector("#audienceForm");
const authorInput = document.querySelector("#authorInput");
const messageInput = document.querySelector("#messageInput");
const commandActions = document.querySelector("#commandActions");
const sayForm = document.querySelector("#sayForm");
const sayInput = document.querySelector("#sayInput");
const sendGreeting = document.querySelector("#sendGreeting");
const clearOverlay = document.querySelector("#clearOverlay");
const clearLog = document.querySelector("#clearLog");
const checkStreamer = document.querySelector("#checkStreamer");
const checkOpenAI = document.querySelector("#checkOpenAI");
const reconnectOverlay = document.querySelector("#reconnectOverlay");
const copyOverlayUrl = document.querySelector("#copyOverlayUrl");
const overlayUrl = document.querySelector("#overlayUrl");
const audienceInput = document.querySelector("#audienceInput");
const energyInput = document.querySelector("#energyInput");
const trustInput = document.querySelector("#trustInput");
const applyStats = document.querySelector("#applyStats");
const eventLog = document.querySelector("#eventLog");
const aiStatus = document.querySelector("#aiStatus");
const proposalList = document.querySelector("#proposalList");

let settings = GagoCore.loadSettings();
let lastHeartbeat = 0;
const overlayHref = `${window.location.origin}/overlay.html`;
overlayUrl.textContent = overlayHref;

const bus = GagoCore.createBus((message) => {
  if (message.command === "overlay-status") {
    lastHeartbeat = Date.now();
    syncFromOverlay(message.payload || {});
    return;
  }

  if (message.command === "reply-proposal") {
    renderProposal(message.payload || {});
    return;
  }

  if (message.command === "ai-status") {
    aiStatus.textContent = message.payload?.ok ? "OpenAI متصل" : `OpenAI تعذر: ${message.payload?.error || "غير معروف"}`;
  }
});

function logEvent(text) {
  const li = document.createElement("li");
  const time = new Date().toLocaleTimeString("ar-SA", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  li.textContent = `${time} - ${text}`;
  eventLog.prepend(li);

  while (eventLog.children.length > 20) {
    eventLog.lastElementChild.remove();
  }
}

function post(command, payload = {}, label = command) {
  bus.post(command, payload, "control");
  logEvent(label);
}

function applyLocalSettings(partial) {
  settings = { ...settings, ...partial };
  GagoCore.saveSettings(settings);
  renderSettings();
  post("set-setting", partial, "تحديث إعدادات العرض");
}

function renderSettings() {
  const mood = GagoCore.moods[settings.mood] || GagoCore.moods.confident;
  currentMood.textContent = mood.label;
  voiceToggle.checked = Boolean(settings.voiceEnabled);
  voiceSelect.value = settings.voiceURI || "__auto__";
  autoReplyToggle.checked = Boolean(settings.autoReply);
  aiToggle.checked = Boolean(settings.aiEnabled);
  approvalToggle.checked = Boolean(settings.approvalRequired);
  bubbleToggle.checked = Boolean(settings.showBubble);
  avatarToggle.checked = Boolean(settings.showAvatar);
  audienceInput.value = settings.audience;
  energyInput.value = settings.energy;
  trustInput.value = settings.trust;

  document.querySelectorAll("[data-mood]").forEach((button) => {
    button.classList.toggle("active", button.dataset.mood === settings.mood);
  });
}

function syncFromOverlay(payload) {
  const streamerLabels = {
    connected: "متصل",
    connecting: "جاري الاتصال",
    disconnected: "غير متصل",
  };
  overlayStatus.textContent = "نشط";
  streamerStatus.textContent = streamerLabels[payload.streamerStatus] || streamerStatus.textContent;
  settings = { ...settings, ...payload };
  lastMessage.textContent = payload.lastMessage || "جاهز";
  renderSettings();
}

function buildMoodButtons() {
  moodButtons.replaceChildren(
    ...Object.entries(GagoCore.moods).map(([mood, profile]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.mood = mood;
      button.textContent = profile.label;
      button.addEventListener("click", () => {
        settings.mood = mood;
        GagoCore.saveSettings({ mood });
        renderSettings();
        post("set-mood", { mood }, `المزاج: ${profile.label}`);
      });
      return button;
    }),
  );
}

function buildQuickActions() {
  quickActions.replaceChildren(
    ...GagoCore.quickPrompts.map((prompt) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = prompt.label;
      button.addEventListener("click", () => {
        post(
          "audience-message",
          {
            author: "اختبار",
            platform: "لوحة التحكم",
            text: prompt.text,
          },
          `اختبار: ${prompt.label}`,
        );
      });
      return button;
    }),
  );
}

function buildCommandActions() {
  commandActions.replaceChildren(
    ...GagoCore.chatCommands.map((command) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = command.label;
      button.title = command.description;
      button.addEventListener("click", () => {
        post(
          "audience-message",
          {
            author: "مشاهد تجريبي",
            platform: "لوحة التحكم",
            text: command.label,
          },
          `أمر شات: ${command.label}`,
        );
      });
      return button;
    }),
  );
}

function sortVoices(voices) {
  return [...voices].sort((first, second) => {
    const firstArabic = first.lang?.toLowerCase().startsWith("ar") ? 0 : 1;
    const secondArabic = second.lang?.toLowerCase().startsWith("ar") ? 0 : 1;
    if (firstArabic !== secondArabic) return firstArabic - secondArabic;
    return first.name.localeCompare(second.name);
  });
}

function buildVoiceOptions() {
  const voices = sortVoices(window.speechSynthesis?.getVoices?.() || []);
  const preferred = GagoCore.findPreferredSaudiVoice(voices, settings.voiceURI);

  const options = [
    {
      value: "__auto__",
      label: preferred ? `تلقائي: ${GagoCore.getVoiceLabel(preferred)}` : "تلقائي: عربي سعودي ar-SA",
    },
    ...voices.map((voice) => ({
      value: voice.voiceURI,
      label: GagoCore.getVoiceLabel(voice),
    })),
  ];

  voiceSelect.replaceChildren(
    ...options.map((option) => {
      const element = document.createElement("option");
      element.value = option.value;
      element.textContent = option.label;
      return element;
    }),
  );

  voiceSelect.value = settings.voiceURI || "__auto__";
}

function renderProposal(proposal) {
  if (!proposal.proposalId) return;

  const card = document.createElement("article");
  card.className = "proposal-card";
  card.dataset.proposalId = proposal.proposalId;

  const meta = document.createElement("div");
  meta.className = "proposal-meta";
  meta.textContent = `${proposal.engine || "reply"} - ${proposal.mood || settings.mood}`;

  const source = document.createElement("div");
  source.className = "proposal-source";
  source.textContent = `${proposal.source || "الجمهور"}: ${proposal.displayText || ""}`;

  const textarea = document.createElement("textarea");
  textarea.value = proposal.reply || "";

  const actions = document.createElement("div");
  actions.className = "proposal-actions";

  const approveButton = document.createElement("button");
  approveButton.type = "button";
  approveButton.textContent = "إرسال إلى OBS";
  approveButton.addEventListener("click", () => {
    post(
      "approve-reply",
      {
        proposalId: proposal.proposalId,
        reply: textarea.value,
      },
      "موافقة على رد Gago",
    );
    card.remove();
  });

  const rejectButton = document.createElement("button");
  rejectButton.type = "button";
  rejectButton.className = "danger-button";
  rejectButton.textContent = "تجاهل";
  rejectButton.addEventListener("click", () => {
    post("reject-reply", { proposalId: proposal.proposalId }, "تجاهل رد مقترح");
    card.remove();
  });

  actions.append(approveButton, rejectButton);
  card.append(meta, source, textarea, actions);
  proposalList.prepend(card);

  while (proposalList.children.length > 8) {
    proposalList.lastElementChild.remove();
  }

  logEvent("وصل رد مقترح بانتظار الموافقة");
}

function testStreamerConnection() {
  const endpoint = GagoCore.streamerConfig.endpoint.startsWith("/")
    ? GagoCore.streamerConfig.endpoint
    : `/${GagoCore.streamerConfig.endpoint}`;
  const url = `ws://${GagoCore.streamerConfig.host}:${GagoCore.streamerConfig.port}${endpoint}`;
  let opened = false;

  streamerStatus.textContent = "جاري الفحص";

  try {
    const socket = new WebSocket(url);
    socket.addEventListener("open", () => {
      opened = true;
      streamerStatus.textContent = "متصل";
      logEvent("Streamer.bot متصل");
      socket.close();
    });
    socket.addEventListener("close", () => {
      if (!opened) streamerStatus.textContent = "غير متصل";
    });
    socket.addEventListener("error", () => {
      if (!opened) streamerStatus.textContent = "غير متصل";
    });
  } catch {
    streamerStatus.textContent = "غير متصل";
  }
}

async function testOpenAIStatus() {
  aiStatus.textContent = "جاري فحص OpenAI";
  try {
    const response = await fetch("/api/gago/status");
    const payload = await response.json();
    if (payload.openaiConfigured) {
      aiStatus.textContent = `OpenAI جاهز - النموذج: ${payload.model}`;
      logEvent("OpenAI جاهز");
    } else {
      aiStatus.textContent = "OpenAI غير مفعّل: اضبط OPENAI_API_KEY ثم شغل server.py";
      logEvent("OpenAI يحتاج مفتاح API");
    }
  } catch {
    aiStatus.textContent = "OpenAI غير متاح: استخدم server.py بدل http.server";
    logEvent("خادم OpenAI المحلي غير متاح");
  }
}

audienceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = GagoCore.normalizeMessage(messageInput.value);
  if (!text) return;

  post(
    "audience-message",
    {
      author: authorInput.value || "مشاهد",
      platform: "لوحة التحكم",
      text,
    },
    `رسالة جمهور: ${text}`,
  );
  messageInput.value = "";
});

sayForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = GagoCore.normalizeMessage(sayInput.value);
  if (!text) return;

  post("say", { text }, `Gago يقول: ${text}`);
  sayInput.value = "";
});

sendGreeting.addEventListener("click", () => {
  post("say", { text: "هلا بالجمهور. أنا Gago، حاضر معكم بثقة وحماس واحترام." }, "جملة افتتاح");
});

clearOverlay.addEventListener("click", () => post("clear", {}, "مسح شاشة OBS"));
clearLog.addEventListener("click", () => eventLog.replaceChildren());
checkStreamer.addEventListener("click", testStreamerConnection);
checkOpenAI.addEventListener("click", testOpenAIStatus);
reconnectOverlay.addEventListener("click", () => post("reconnect-streamer", {}, "إعادة اتصال Streamer.bot"));

copyOverlayUrl.addEventListener("click", async () => {
  const url = overlayUrl.textContent.trim();
  try {
    await navigator.clipboard.writeText(url);
    logEvent("تم نسخ رابط OBS");
  } catch {
    logEvent(`رابط OBS: ${url}`);
  }
});

voiceToggle.addEventListener("change", () => applyLocalSettings({ voiceEnabled: voiceToggle.checked }));
voiceSelect.addEventListener("change", () => {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  const selected = voices.find((voice) => voice.voiceURI === voiceSelect.value);
  applyLocalSettings({
    voiceURI: voiceSelect.value === "__auto__" ? "" : voiceSelect.value,
    voiceLang: selected?.lang || "ar-SA",
  });
});
autoReplyToggle.addEventListener("change", () => applyLocalSettings({ autoReply: autoReplyToggle.checked }));
aiToggle.addEventListener("change", () => applyLocalSettings({ aiEnabled: aiToggle.checked }));
approvalToggle.addEventListener("change", () => applyLocalSettings({ approvalRequired: approvalToggle.checked }));
bubbleToggle.addEventListener("change", () => applyLocalSettings({ showBubble: bubbleToggle.checked }));
avatarToggle.addEventListener("change", () => applyLocalSettings({ showAvatar: avatarToggle.checked }));

applyStats.addEventListener("click", () => {
  const stats = {
    audience: Number(audienceInput.value || 0),
    energy: GagoCore.clamp(Number(energyInput.value || 0), 0, 100),
    trust: GagoCore.clamp(Number(trustInput.value || 0), 0, 100),
  };
  settings = { ...settings, ...stats };
  GagoCore.saveSettings(stats);
  renderSettings();
  post("stats", stats, "تطبيق الإحصائيات");
});

window.setInterval(() => {
  if (!lastHeartbeat || Date.now() - lastHeartbeat > 5000) {
    overlayStatus.textContent = "بانتظار OBS";
  }
}, 1500);

buildMoodButtons();
buildQuickActions();
buildCommandActions();
buildVoiceOptions();
if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = buildVoiceOptions;
}
renderSettings();
testStreamerConnection();
testOpenAIStatus();
logEvent("لوحة التحكم جاهزة");
