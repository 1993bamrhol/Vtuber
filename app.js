const avatarWrap = document.querySelector("#avatarWrap");
const chatLog = document.querySelector("#chatLog");
const composer = document.querySelector("#composer");
const messageInput = document.querySelector("#messageInput");
const quickActions = document.querySelectorAll(".quick-actions button");
const moodButtons = document.querySelectorAll(".mood-button");
const voiceToggle = document.querySelector("#voiceToggle");
const streamerStatus = document.querySelector("#streamerStatus");
const streamerStatusText = document.querySelector("#streamerStatusText");
const streamerReconnect = document.querySelector("#streamerReconnect");
const audienceCount = document.querySelector("#audienceCount");
const energyScore = document.querySelector("#energyScore");
const trustScore = document.querySelector("#trustScore");
const memoryList = document.querySelector("#memoryList");

const streamerConfig = {
  host: "127.0.0.1",
  port: 8080,
  endpoint: "/",
  reconnectMs: 3500,
  events: {
    Twitch: ["ChatMessage", "Follow", "Cheer", "Sub", "ReSub", "GiftSub", "GiftBomb", "Raid", "RewardRedemption"],
    YouTube: ["Message", "SuperChat", "SuperSticker", "NewSponsor", "MembershipGift", "GiftMembershipReceived"],
    Kick: ["ChatMessage", "Follow", "Subscription", "GiftSubscription", "MassGiftSubscription", "RewardRedemption"],
  },
};

const state = {
  mood: "confident",
  voiceEnabled: false,
  streamerStatus: "disconnected",
  audience: 128,
  energy: 82,
  trust: 91,
  memory: ["أول دخول بث", "الجمهور يحب التحديات", "النبرة الحالية واثقة"],
};

let streamerSocket;
let streamerReconnectTimer;
let streamerAttempt = 0;

const moodProfiles = {
  confident: {
    label: "واثق",
    opener: "اسمعني زين",
    cadence: "ثابتة",
    energyDelta: 2,
  },
  hype: {
    label: "حماسي",
    opener: "يا سلام، هذا الكلام",
    cadence: "سريعة",
    energyDelta: 5,
  },
  calm: {
    label: "هادئ",
    opener: "خلينا ناخذها بعقل",
    cadence: "هادئة",
    energyDelta: -1,
  },
  challenge: {
    label: "تحدي",
    opener: "دخلنا منطقة الجد",
    cadence: "حادة وواضحة",
    energyDelta: 4,
  },
};

const responseBank = [
  {
    test: /(مرحبا|هلا|سلام|اهلا|أهلا)/i,
    replies: [
      "هلا باللي نور البث. مكانك قدام، وخلينا نرفع الليلة خطوة خطوة.",
      "أهلًا وسهلًا. دخولك محسوب، والجو صار أقوى.",
      "يا مرحبا. Gago حاضر، والجمهور اللي يدخل باحترام نرفعه فوق.",
    ],
  },
  {
    test: /(اسمك|من انت|مين انت|شخصيتك)/i,
    replies: [
      "أنا Gago: شاب رجولي، مباشر، أسمع الجمهور وأرد بسرعة. الحماس عندي مضبوط، والاحترام خط أحمر.",
      "Gago يعني حضور قوي بدون صراخ فارغ. نضحك، نتحدى، ونسولف كأننا في مجلس بث واحد.",
      "شخصيتي بسيطة: ثقة، شهامة، خفة دم، وردود ما تترك الرسالة معلقة.",
    ],
  },
  {
    test: /(تحدي|اتحداك|قوي|فوز)/i,
    replies: [
      "التحدي المقبول: ثلاث جولات، لا أعذار، واللي يخسر يقول للجمهور كلمة محترمة من القلب.",
      "أبشر. نرفع المستوى الآن: سؤال سريع، قرار أسرع، وتنفيذ بدون تردد.",
      "هذا مزاجي. أعطني تحدي واضح، وأنا أحوله إلى لحظة نار في البث.",
    ],
  },
  {
    test: /(نكتة|ضحك|مزحة|فكاهة)/i,
    replies: [
      "مرة واحد دخل البث وقال: عندي سؤال سريع. السؤال أخذ ثلاث حلقات وموسم إضافي.",
      "أنا لا أتأخر في الرد، أنا فقط أعطي الرسالة هيبة قبل ما أوصلها.",
      "الجمهور يقول ارفع الحماس، وأنا رفعت الحاجب. بداية مقبولة.",
    ],
  },
  {
    test: /(نصيحة|ابدأ|بث|محتوى|يوتيوبر|ستريمر)/i,
    replies: [
      "ابدأ بما عندك، لكن لا تبدأ بعشوائية. اختر شخصية واضحة، موعد ثابت، وفكرة واحدة يتذكرك الناس بها.",
      "أقوى صانع محتوى ليس صاحب أعلى صوت، بل صاحب عادة ثابتة وجودة تتحسن كل أسبوع.",
      "خلك واضح مع جمهورك: ماذا تقدم، لماذا يتابعونك، ومتى يجدونك. بعدها طور الصوت والصورة بالتدريج.",
    ],
  },
  {
    test: /(زعلان|حزين|تعبان|خايف|قلق)/i,
    replies: [
      "أفهمك. خذ نفس، لا تحتاج تثبت قوتك طول الوقت. القوة أحيانًا أنك تهدأ وتكمل خطوة صغيرة.",
      "ما راح أقلل من شعورك. اجلس معنا شوي، نخلي الجو أخف، وبكرة له حساب ثاني.",
      "إذا اليوم ثقيل، نخففه مع بعض. رسالة واحدة، دقيقة واحدة، وبداية جديدة.",
    ],
  },
  {
    test: /(غضب|معصب|كره|تنمر|اهانة|إهانة)/i,
    replies: [
      "نوقف هنا باحترام. الحدة مسموحة في اللعب، لكن الإهانة ما لها مكان في بث Gago.",
      "خلينا نطلعها بشكل نظيف. انتقد الفكرة، لا تكسر الشخص.",
      "القوة الحقيقية أنك تملك ردك. نكمل بكلام واضح ومحترم.",
    ],
  },
  {
    test: /(لعبة|قيم|بلاي|ماين|فورت|فيفا|روبلوكس)/i,
    replies: [
      "لو دخلنا قيم الآن، أبي جمهور صاحي: تكتيك، تركيز، وضحكة بعد كل لقطة صعبة.",
      "اللعب عندي مو بس فوز. نبي لقطة تنحفظ، قرار ذكي، وردة فعل تليق بالجمهور.",
      "اختر اللعبة، وأنا أختار المزاج: هدوء قبل البداية، حماس وقت الاشتباك.",
    ],
  },
];

const fallbackReplies = [
  "وصلتني رسالتك. خليني أرد عليك بأسلوب Gago: واضح، محترم، وفيه طاقة.",
  "الفكرة حلوة. أعطني زاوية أكثر، وأنا أحولها لتفاعل أقوى مع الجمهور.",
  "أنا معك. نقدر نخليها سؤال للجمهور أو نحولها لتحدي سريع.",
  "هذه تصلح كلقطة بث. نأخذها، نرتبها، ونطلع منها رد يعلق في الذاكرة.",
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function normalizeMessage(text) {
  return text.trim().replace(/\s+/g, " ");
}

function renderStats() {
  audienceCount.textContent = state.audience.toLocaleString("ar-SA");
  energyScore.textContent = `${state.energy}%`;
  trustScore.textContent = `${state.trust}%`;
}

function renderMemory() {
  memoryList.replaceChildren(
    ...state.memory.slice(0, 5).map((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      return li;
    }),
  );
}

function renderStreamerStatus(status, detail = "") {
  state.streamerStatus = status;
  streamerStatus.className = `bot-status ${status}`;

  const labels = {
    connected: "Streamer.bot متصل",
    connecting: "جاري الاتصال بـ Streamer.bot",
    disconnected: "Streamer.bot غير متصل",
  };

  streamerStatusText.textContent = detail ? `${labels[status]} - ${detail}` : labels[status];
}

function addMessage(author, text, role) {
  const article = document.createElement("article");
  article.className = `message ${role}`;

  const meta = document.createElement("div");
  meta.className = "message-meta";
  meta.textContent = author;

  const body = document.createElement("div");
  body.className = "message-text";
  body.textContent = text;

  article.append(meta, body);
  chatLog.append(article);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function remember(text) {
  const clean = normalizeMessage(text);
  if (!clean) return;

  const shortText = clean.length > 46 ? `${clean.slice(0, 43)}...` : clean;
  const memoryEntry = `رسالة: ${shortText}`;
  state.memory = [memoryEntry, ...state.memory.filter((item) => item !== memoryEntry)].slice(0, 5);
  renderMemory();
}

function detectTopic(text) {
  return responseBank.find((entry) => entry.test.test(text));
}

function buildReply(input) {
  const profile = moodProfiles[state.mood];
  const topic = detectTopic(input);
  const core = topic ? pick(topic.replies) : pick(fallbackReplies);
  const closer =
    state.mood === "challenge"
      ? " أعطني الخطوة التالية."
      : state.mood === "hype"
        ? " خلوها تشتعل في الشات."
        : state.mood === "calm"
          ? " نمشيها بهدوء وثبات."
          : " وأنا ماسك الجو معكم.";

  return `${profile.opener}. ${core}${closer}`;
}

function getFirstValue(source, paths) {
  for (const path of paths) {
    const value = path.split(".").reduce((current, key) => current?.[key], source);
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }

  return "";
}

function extractStreamerMessage(payload) {
  const data = payload.data || {};
  const event = payload.event || {};
  const text = getFirstValue(data, [
    "message.message",
    "message.text",
    "message.body",
    "message.content",
    "text",
    "body",
    "content",
  ]);
  const author =
    getFirstValue(data, [
      "user.displayName",
      "user.name",
      "user.userName",
      "user.login",
      "user.username",
      "message.displayName",
      "message.userName",
      "message.username",
      "author.displayName",
      "author.name",
      "author.channelName",
    ]) || "مشاهد";

  return {
    author,
    platform: event.source || "Streamer.bot",
    text,
  };
}

function isChatEvent(payload) {
  const source = payload.event?.source;
  const type = payload.event?.type;

  return (
    (source === "Twitch" && type === "ChatMessage") ||
    (source === "YouTube" && type === "Message") ||
    (source === "Kick" && type === "ChatMessage")
  );
}

function buildSignalMessage(payload) {
  const data = payload.data || {};
  const event = payload.event || {};
  const source = event.source || "Streamer.bot";
  const type = event.type || "Event";
  const name =
    getFirstValue(data, [
      "user.displayName",
      "user.name",
      "user.userName",
      "user.username",
      "message.displayName",
      "fromUserName",
      "fromUser",
      "sender.name",
    ]) || "أحد الجمهور";

  const eventText = {
    Follow: "تابع القناة",
    Cheer: "دعم البث",
    Sub: "اشترك في القناة",
    ReSub: "جدد الاشتراك",
    GiftSub: "أهدى اشتراكا",
    GiftBomb: "أهدى مجموعة اشتراكات",
    Raid: "دخل برايد",
    RewardRedemption: "استخدم مكافأة",
    SuperChat: "أرسل Super Chat",
    SuperSticker: "أرسل Super Sticker",
    NewSponsor: "أصبح عضوا",
    MembershipGift: "أهدى عضوية",
    GiftMembershipReceived: "استقبل عضوية هدية",
    Subscription: "اشترك في القناة",
    GiftSubscription: "أهدى اشتراكا",
    MassGiftSubscription: "أهدى اشتراكات كثيرة",
  }[type];

  if (!eventText) return null;

  const display = `${name} ${eventText} على ${source}`;
  return {
    display,
    prompt: `${display}. اشكره برد قصير رجولي ومتحمس.`,
  };
}

function updateMood(mood) {
  state.mood = mood;
  moodButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.mood === mood);
  });

  const profile = moodProfiles[mood];
  state.energy = clamp(state.energy + profile.energyDelta, 35, 100);
  state.memory = [`النمط: ${profile.label}، الوتيرة ${profile.cadence}`, ...state.memory].slice(0, 5);
  renderStats();
  renderMemory();
}

function speak(text) {
  if (!state.voiceEnabled || !("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ar-SA";
  utterance.rate = state.mood === "hype" ? 1.08 : state.mood === "calm" ? 0.9 : 0.98;
  utterance.pitch = state.mood === "challenge" ? 0.88 : 0.95;
  window.speechSynthesis.speak(utterance);
}

function setSpeaking(isSpeaking) {
  avatarWrap.classList.toggle("speaking", isSpeaking);
}

function respondTo(input) {
  const reply = buildReply(input);
  const delay = clamp(360 + input.length * 8, 480, 1100);

  setSpeaking(true);
  window.setTimeout(() => {
    addMessage("Gago", reply, "gago");
    speak(reply);
    state.audience += Math.floor(Math.random() * 9) + 2;
    state.energy = clamp(state.energy + Math.floor(Math.random() * 4), 35, 100);
    state.trust = clamp(state.trust + (detectTopic(input) ? 1 : 0), 55, 100);
    renderStats();
  }, delay);

  window.setTimeout(() => setSpeaking(false), delay + 1500);
}

function handleAudienceMessage(rawText, meta = {}) {
  const text = normalizeMessage(rawText);
  if (!text) return;

  const author = meta.author ? `${meta.platform || "الجمهور"} · ${meta.author}` : "الجمهور";
  addMessage(author, text, "user");
  remember(meta.author ? `${meta.author}: ${text}` : text);
  respondTo(meta.responsePrompt || text);
}

function handleStreamerPayload(payload) {
  if (!payload?.event) return;

  if (isChatEvent(payload)) {
    const message = extractStreamerMessage(payload);
    if (message.text) {
      handleAudienceMessage(message.text, {
        author: message.author,
        platform: message.platform,
      });
    }
    return;
  }

  const signal = buildSignalMessage(payload);
  if (signal) {
    handleAudienceMessage(signal.display, {
      author: "إشارة بث",
      platform: payload.event.source,
      responsePrompt: signal.prompt,
    });
  }
}

function subscribeToStreamerEvents(socket) {
  socket.send(
    JSON.stringify({
      request: "Subscribe",
      id: `gago-subscribe-${Date.now()}`,
      events: streamerConfig.events,
    }),
  );
}

function scheduleStreamerReconnect(attemptId = streamerAttempt) {
  if (attemptId !== streamerAttempt) return;

  window.clearTimeout(streamerReconnectTimer);
  streamerReconnectTimer = window.setTimeout(() => {
    if (attemptId === streamerAttempt) connectStreamerBot();
  }, streamerConfig.reconnectMs);
}

function connectStreamerBot() {
  if (!("WebSocket" in window)) {
    renderStreamerStatus("disconnected", "المتصفح لا يدعم WebSocket");
    return;
  }

  if (streamerSocket && [WebSocket.CONNECTING, WebSocket.OPEN].includes(streamerSocket.readyState)) {
    streamerSocket.close();
  }

  const endpoint = streamerConfig.endpoint.startsWith("/") ? streamerConfig.endpoint : `/${streamerConfig.endpoint}`;
  const url = `ws://${streamerConfig.host}:${streamerConfig.port}${endpoint}`;
  const attemptId = ++streamerAttempt;

  renderStreamerStatus("connecting", `${streamerConfig.host}:${streamerConfig.port}`);
  window.clearTimeout(streamerReconnectTimer);

  try {
    streamerSocket = new WebSocket(url);
  } catch (error) {
    renderStreamerStatus("disconnected", "تعذر بدء الاتصال");
    scheduleStreamerReconnect(attemptId);
    return;
  }

  streamerSocket.addEventListener("open", () => {
    if (attemptId !== streamerAttempt) return;
    renderStreamerStatus("connected", `${streamerConfig.host}:${streamerConfig.port}`);
    subscribeToStreamerEvents(streamerSocket);
  });

  streamerSocket.addEventListener("message", (event) => {
    if (attemptId !== streamerAttempt) return;

    try {
      const payload = JSON.parse(event.data);
      if (payload.status) return;
      handleStreamerPayload(payload);
    } catch (error) {
      console.warn("Streamer.bot payload ignored", error);
    }
  });

  streamerSocket.addEventListener("close", () => {
    if (attemptId !== streamerAttempt) return;
    renderStreamerStatus("disconnected", "سأحاول مجددا");
    scheduleStreamerReconnect(attemptId);
  });

  streamerSocket.addEventListener("error", () => {
    if (attemptId !== streamerAttempt) return;
    renderStreamerStatus("disconnected", "افتح WebSocket Server");
  });
}

composer.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = messageInput.value;
  messageInput.value = "";
  handleAudienceMessage(text);
});

quickActions.forEach((button) => {
  button.addEventListener("click", () => handleAudienceMessage(button.dataset.message));
});

moodButtons.forEach((button) => {
  button.addEventListener("click", () => updateMood(button.dataset.mood));
});

voiceToggle.addEventListener("click", () => {
  state.voiceEnabled = !state.voiceEnabled;
  voiceToggle.setAttribute("aria-pressed", String(state.voiceEnabled));
  voiceToggle.title = state.voiceEnabled ? "إيقاف الصوت" : "تشغيل الصوت";
});

streamerReconnect.addEventListener("click", connectStreamerBot);

renderStats();
renderMemory();
renderStreamerStatus("disconnected");
connectStreamerBot();
addMessage("Gago", "هلا بالجمهور. أنا Gago، حاضر معكم بثقة، حماس، واحترام. ارموا أول رسالة.", "gago");
