
require("dotenv").config();

const TelegramBot = require("node-telegram-bot-api");
const {
  sendOtp,
  verifyOtp,
  normalizePhone
} = require("./msg91");

const token = process.env.TELEGRAM_BOT_TOKEN;

if (!token) {
  console.error("Missing TELEGRAM_BOT_TOKEN in environment.");
  process.exit(1);
}

const bot = new TelegramBot(token, { polling: true });

const sessions = new Map();
const cooldowns = new Map();

const RATE_LIMIT_MS = 60000;

const services = [
  { id: "my_app", label: "My App / Website" },
  { id: "customer_portal", label: "Customer Portal" },
  { id: "other", label: "Other (my service)" }
];

// Main keyboard
function mainKeyboard() {
  return {
    inline_keyboard: [
      [
        {
          text: "📲 Send OTP",
          callback_data: "send_otp"
        }
      ]
    ]
  };
}

// Service keyboard
function serviceKeyboard() {
  return {
    inline_keyboard: [
      ...services.map(service => [
        {
          text: service.label,
          callback_data: `service:${service.id}`
        }
      ]),
      [
        {
          text: "⬅️ Back",
          callback_data: "home"
        }
      ]
    ]
  };
}

// Home message
function homeText() {
  return (
    "🤖 *HR HABIB OTP Bot*\n\n" +
    "নিজের অ্যাপ বা ওয়েবসাইটের OTP নিজের ফোন নম্বরে পাঠাতে নিচের বোতাম চাপুন।"
  );
}

// Start command
bot.onText(/\/start/, async msg => {
  const chatId = msg.chat.id;

  sessions.delete(chatId);

  await bot.sendMessage(
    chatId,
    homeText(),
    {
      parse_mode: "Markdown",
      reply_markup: mainKeyboard()
    }
  );
});

// Inline keyboard handler
bot.on("callback_query", async query => {
  const chatId = query.message.chat.id;
  const data = query.data;

  await bot.answerCallbackQuery(query.id).catch(() => {});

  if (data === "home") {
    sessions.delete(chatId);

    return bot.sendMessage(
      chatId,
      homeText(),
      {
        parse_mode: "Markdown",
        reply_markup: mainKeyboard()
      }
    );
  }

  if (data === "send_otp") {
    return bot.sendMessage(
      chatId,
      "কোন নিজের বা অনুমোদিত সার্ভিসের জন্য OTP পাঠাবেন?",
      {
        reply_markup: serviceKeyboard()
      }
    );
  }

  if (data.startsWith("service:")) {
    const serviceId = data.split(":")[1];

    const service = services.find(
      item => item.id === serviceId
    );

    if (!service) return;

    sessions.set(chatId, {
      step: "phone",
      service: service.label
    });

    return bot.sendMessage(
      chatId,
      `*${service.label}* নির্বাচিত হয়েছে।\n\n` +
      "আপনার নিজের ফোন নম্বর country code-সহ পাঠান।\n\n" +
      "উদাহরণ: 919876543210\n\n" +
      "শুধু নিজের অথবা অনুমতিপ্রাপ্ত নম্বর ব্যবহার করুন।",
      {
        parse_mode: "Markdown"
      }
    );
  }
});

// Message handler
bot.on("message", async msg => {
  if (!msg.text || msg.text.startsWith("/")) return;

  const chatId = msg.chat.id;
  const session = sessions.get(chatId);

  if (!session) return;

  // Phone number step
  if (session.step === "phone") {

    let phone;

    try {
      phone = normalizePhone(msg.text);
    } catch (error) {
      return bot.sendMessage(chatId, error.message);
    }

    const lastSent = cooldowns.get(chatId) || 0;

    if (Date.now() - lastSent < RATE_LIMIT_MS) {
      const wait = Math.ceil(
        (RATE_LIMIT_MS - (Date.now() - lastSent)) / 1000
      );

      return bot.sendMessage(
        chatId,
        `নিরাপত্তার জন্য ${wait} সেকেন্ড অপেক্ষা করুন।`
      );
    }

    try {
      await sendOtp(phone);

      cooldowns.set(chatId, Date.now());

      sessions.set(chatId, {
        ...session,
        step: "otp",
        phone
      });

      return bot.sendMessage(
        chatId,
        "✅ OTP পাঠানোর অনুরোধ সফল হয়েছে।\n\n" +
        `সার্ভিস: ${session.service}\n` +
        `নম্বর: +${phone}\n\n` +
        "আপনার ফোনে পাওয়া OTP এখানে লিখুন।"
      );

    } catch (error) {

      console.error(
        "MSG91 Send Error:",
        error.response?.data || error.message
      );

      return bot.sendMessage(
        chatId,
        "❌ OTP পাঠানো যায়নি। MSG91 API Key, Template ID এবং নম্বর পরীক্ষা করুন।"
      );
    }
  }

  // OTP verification step
  if (session.step === "otp") {

    const otp = msg.text.trim();

    if (!/^\d{4,8}$/.test(otp)) {
      return bot.sendMessage(
        chatId,
        "❌ সঠিক OTP লিখুন (৪-৮ অঙ্ক)।"
      );
    }

    try {

      const result = await verifyOtp(
        session.phone,
        otp
      );

      sessions.delete(chatId);

      const status =
        result?.type ||
        result?.message ||
        result?.status ||
        "Verification response received";

      return bot.sendMessage(
        chatId,
        `MSG91 Response: ${String(status)}`
      );

    } catch (error) {

      console.error(
        "MSG91 Verify Error:",
        error.response?.data || error.message
      );

      return bot.sendMessage(
        chatId,
        "❌ OTP যাচাই করা যায়নি। আবার চেষ্টা করুন।"
      );
    }
  }
});

// Telegram polling error
bot.on("polling_error", error => {
  console.error(
    "Telegram Polling Error:",
    error.message
  );
});

console.log("HR HABIB MSG91 OTP Bot is running successfully!");
