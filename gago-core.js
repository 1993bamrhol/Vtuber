(function () {
  const channelName = "gago-control";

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

  const moods = {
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

  const quickPrompts = [
    { label: "ترحيب", text: "رحب بالجمهور يا Gago" },
    { label: "تحدي", text: "اعطنا تحدي قوي اليوم" },
    { label: "الشخصية", text: "ما هي شخصيتك يا Gago؟" },
    { label: "مزحة", text: "قل نكتة خفيفة للجمهور" },
    { label: "نصيحة", text: "انصح شخص يريد يبدأ بث" },
    { label: "شكر الدعم", text: "اشكر شخص دعم البث برد قصير وحماسي" },
  ];

  const chatCommands = [
    {
      key: "gago",
      trigger: "gago",
      label: "!gago",
      aliases: ["gago", "قاقو", "جاجو"],
      description: "تعريف سريع بالشخصية",
      prompt: "عرّف نفسك للجمهور برد قصير وواثق.",
    },
    {
      key: "challenge",
      trigger: "تحدي",
      label: "!تحدي",
      aliases: ["تحدي", "challenge"],
      description: "تحدي سريع للجمهور",
      prompt: "اعط الجمهور تحدي بث سريع وممتع.",
      mood: "challenge",
    },
    {
      key: "tip",
      trigger: "نصيحة",
      label: "!نصيحة",
      aliases: ["نصيحة", "نصائح", "tip", "advice"],
      description: "نصيحة مختصرة لصانع محتوى أو مشاهد",
      prompt: "اعط نصيحة عملية قصيرة لصانع محتوى جديد.",
      mood: "calm",
    },
    {
      key: "joke",
      trigger: "مزحة",
      label: "!مزحة",
      aliases: ["مزحة", "نكتة", "ضحك", "joke"],
      description: "مزحة خفيفة بدون إساءة",
      prompt: "قل مزحة خفيفة للجمهور بدون تنمر أو إساءة.",
      mood: "hype",
    },
    {
      key: "welcome",
      trigger: "ترحيب",
      label: "!ترحيب",
      aliases: ["ترحيب", "هلا", "welcome"],
      description: "ترحيب بالحضور",
      prompt: "رحب بالجمهور بطريقة رجولية ودافئة.",
      mood: "confident",
    },
    {
      key: "persona",
      trigger: "شخصية",
      label: "!شخصية",
      aliases: ["شخصية", "من_انت", "مين_انت", "persona"],
      description: "شرح شخصية Gago",
      prompt: "اشرح شخصية Gago في جملة قصيرة.",
    },
    {
      key: "voice",
      trigger: "صوت",
      label: "!صوت",
      aliases: ["صوت", "voice"],
      description: "حالة الصوت السعودي",
      reply: "الصوت مضبوط على عربي سعودي ar-SA إذا كان متوفر في النظام. فعّل صوت Gago من لوحة التحكم.",
    },
    {
      key: "commands",
      trigger: "اوامر",
      label: "!اوامر",
      aliases: ["اوامر", "أوامر", "commands", "help"],
      description: "عرض أوامر الشات",
      reply: "الأوامر المتاحة: !gago، !تحدي، !نصيحة، !مزحة، !ترحيب، !شخصية، !صوت.",
    },
  ];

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
    {
      test: /(تابع|اشترك|اشتراك|دعم|هدية|عضوية|super|raid|رايد)/i,
      replies: [
        "هذا دعم ينحط على الراس. شكرًا من القلب، وجودك يرفع البث كله.",
        "وصل الدعم ووصلت الرسالة. Gago يشكرك قدام الجمهور، وكفو عليك.",
        "اللي يدعم المكان باحترام، نرد له التقدير قدام الكل. شكرًا لك.",
      ],
    },
  ];

  const fallbackReplies = [
    "وصلتني رسالتك. خليني أرد عليك بأسلوب Gago: واضح، محترم، وفيه طاقة.",
    "الفكرة حلوة. أعطني زاوية أكثر، وأنا أحولها لتفاعل أقوى مع الجمهور.",
    "أنا معك. نقدر نخليها سؤال للجمهور أو نحولها لتحدي سريع.",
    "هذه تصلح كلقطة بث. نأخذها، نرتبها، ونطلع منها رد يعلق في الذاكرة.",
  ];

  const defaultSettings = {
    mood: "confident",
    voiceEnabled: false,
    voiceURI: "",
    voiceLang: "ar-SA",
    autoReply: true,
    aiEnabled: false,
    approvalRequired: true,
    showBubble: true,
    showAvatar: true,
    audience: 128,
    energy: 82,
    trust: 91,
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function normalizeMessage(text) {
    return String(text || "").trim().replace(/\s+/g, " ");
  }

  function detectTopic(text) {
    return responseBank.find((entry) => entry.test.test(text));
  }

  function resolveChatCommand(text) {
    const clean = normalizeMessage(text);
    const match = clean.match(/^!([^\s]+)(?:\s+(.+))?$/);
    if (!match) return null;

    const rawCommand = match[1].toLowerCase();
    const args = normalizeMessage(match[2] || "");
    const command = chatCommands.find((entry) => entry.aliases.some((alias) => alias.toLowerCase() === rawCommand));
    if (!command) {
      return {
        key: "unknown",
        label: rawCommand,
        reply: "ما عرفت هذا الأمر. اكتب !اوامر وشوف الأوامر المتاحة.",
      };
    }

    return {
      ...command,
      args,
      prompt: args ? `${command.prompt || command.description} الطلب الإضافي من الجمهور: ${args}` : command.prompt,
    };
  }

  function buildReply(input, mood = "confident") {
    const profile = moods[mood] || moods.confident;
    const topic = detectTopic(input);
    const core = topic ? pick(topic.replies) : pick(fallbackReplies);
    const closer =
      mood === "challenge"
        ? " أعطني الخطوة التالية."
        : mood === "hype"
          ? " خلوها تشتعل في الشات."
          : mood === "calm"
            ? " نمشيها بهدوء وثبات."
            : " وأنا ماسك الجو معكم.";

    return `${profile.opener}. ${core}${closer}`;
  }

  function findPreferredSaudiVoice(voices, selectedURI = "") {
    const voiceList = Array.from(voices || []);
    const selected = selectedURI ? voiceList.find((voice) => voice.voiceURI === selectedURI) : null;
    if (selected) return selected;

    return (
      voiceList.find((voice) => voice.lang?.toLowerCase() === "ar-sa") ||
      voiceList.find((voice) => /saudi|saudi arabia|ar-sa/i.test(`${voice.name} ${voice.lang}`)) ||
      voiceList.find((voice) => voice.lang?.toLowerCase().startsWith("ar")) ||
      null
    );
  }

  function getVoiceLabel(voice) {
    if (!voice) return "تلقائي عربي سعودي";
    return `${voice.name} (${voice.lang || "بدون لغة"})`;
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

  function loadSettings() {
    try {
      return {
        ...defaultSettings,
        ...JSON.parse(localStorage.getItem("gago:settings") || "{}"),
      };
    } catch {
      return { ...defaultSettings };
    }
  }

  function saveSettings(settings) {
    localStorage.setItem("gago:settings", JSON.stringify({ ...loadSettings(), ...settings }));
  }

  function createMessageId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function createBus(onMessage) {
    const seen = new Set();
    const channel = "BroadcastChannel" in window ? new BroadcastChannel(channelName) : null;

    function receive(message) {
      if (!message?.id || seen.has(message.id)) return;
      seen.add(message.id);
      onMessage?.(message);
    }

    channel?.addEventListener("message", (event) => receive(event.data));

    window.addEventListener("storage", (event) => {
      if (event.key !== "gago:last-command" || !event.newValue) return;
      try {
        receive(JSON.parse(event.newValue));
      } catch {
        return;
      }
    });

    return {
      post(command, payload = {}, source = "control") {
        const message = {
          id: createMessageId(),
          source,
          command,
          payload,
          time: Date.now(),
        };

        channel?.postMessage(message);
        localStorage.setItem("gago:last-command", JSON.stringify(message));
        return message;
      },
      close() {
        channel?.close();
      },
    };
  }

  function createStreamerClient(options = {}) {
    let socket;
    let reconnectTimer;
    let attempt = 0;

    function renderStatus(status, detail = "") {
      options.onStatus?.(status, detail);
    }

    function subscribe(currentSocket) {
      if (options.subscribe === false) return;
      currentSocket.send(
        JSON.stringify({
          request: "Subscribe",
          id: `gago-subscribe-${Date.now()}`,
          events: streamerConfig.events,
        }),
      );
    }

    function scheduleReconnect(attemptId) {
      if (options.autoReconnect === false || attemptId !== attempt) return;
      window.clearTimeout(reconnectTimer);
      reconnectTimer = window.setTimeout(() => {
        if (attemptId === attempt) connect();
      }, streamerConfig.reconnectMs);
    }

    function connect() {
      if (!("WebSocket" in window)) {
        renderStatus("disconnected", "المتصفح لا يدعم WebSocket");
        return;
      }

      if (socket && [WebSocket.CONNECTING, WebSocket.OPEN].includes(socket.readyState)) {
        socket.close();
      }

      const endpoint = streamerConfig.endpoint.startsWith("/") ? streamerConfig.endpoint : `/${streamerConfig.endpoint}`;
      const url = `ws://${streamerConfig.host}:${streamerConfig.port}${endpoint}`;
      const attemptId = ++attempt;

      window.clearTimeout(reconnectTimer);
      renderStatus("connecting", `${streamerConfig.host}:${streamerConfig.port}`);

      try {
        socket = new WebSocket(url);
      } catch {
        renderStatus("disconnected", "تعذر بدء الاتصال");
        scheduleReconnect(attemptId);
        return;
      }

      socket.addEventListener("open", () => {
        if (attemptId !== attempt) return;
        renderStatus("connected", `${streamerConfig.host}:${streamerConfig.port}`);
        subscribe(socket);
        options.onOpen?.();
      });

      socket.addEventListener("message", (event) => {
        if (attemptId !== attempt) return;

        try {
          const payload = JSON.parse(event.data);
          if (payload.status) {
            options.onAck?.(payload);
            return;
          }
          options.onEvent?.(payload);
        } catch (error) {
          options.onError?.(error);
        }
      });

      socket.addEventListener("close", () => {
        if (attemptId !== attempt) return;
        renderStatus("disconnected", "سأحاول مجددا");
        scheduleReconnect(attemptId);
      });

      socket.addEventListener("error", () => {
        if (attemptId !== attempt) return;
        renderStatus("disconnected", "افتح WebSocket Server");
      });
    }

    function disconnect() {
      attempt += 1;
      window.clearTimeout(reconnectTimer);
      socket?.close();
      renderStatus("disconnected", "متوقف");
    }

    return { connect, disconnect };
  }

  window.GagoCore = {
    streamerConfig,
    moods,
    quickPrompts,
    chatCommands,
    defaultSettings,
    clamp,
    normalizeMessage,
    buildReply,
    detectTopic,
    resolveChatCommand,
    findPreferredSaudiVoice,
    getVoiceLabel,
    extractStreamerMessage,
    isChatEvent,
    buildSignalMessage,
    loadSettings,
    saveSettings,
    createBus,
    createStreamerClient,
  };
})();
