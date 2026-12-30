require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const { sendOtp, verifyOtp, resendOtp, normalizePhone } = require("./msg91");

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("Missing TELEGRAM_BOT_TOKEN. Copy .env.example to .env and configure it.");
  process.exit(1);
}

const bot = new TelegramBot(token, { polling: true });
const sessions = new Map();
const cooldowns = new Map();
const RATE_LIMIT_MS = 60_000;

const services = [
  { id: "my_app", label: "My App / Website" },
  { id: "customer_portal", label: "Customer Portal" },
  { id: "other", label: "Other (my service)" }
];

function mainKeyboard() {
  return { inline_keyboard: [[{ text: "📲 Send OTP", callback_data: "send_otp" }]] };
}
function serviceKeyboard() {
  return { inline_keyboard: services.map(s => [{ text: s.label, callback_data: `service:${s.id}` }])
    .concat([[{ text: "⬅️ Back", callback_data: "home" }]]) };
}
function homeText() {
  return "🤖 *HR HABIB OTP Bot*\\n\\nনিজের অ্যাপ/ওয়েবসাইটের OTP আপনার নিজের ফোন নম্বরে পাঠাতে নিচের বোতাম চাপুন।";
}

bot.onText(/\/start/, msg => {
  sessions.delete(msg.chat.id);
  bot.sendMessage(msg.chat.id, homeText(), { parse_mode: "Markdown", reply_markup: mainKeyboard() });
});

bot.on("callback_query", async query => {
  const chatId = query.message.chat.id;
  const data = query.data;
  await bot.answerCallbackQuery(query.id).catch(() => {});
  if (data === "home") {
    sessions.delete(chatId);
    return bot.sendMessage(chatId, homeText(), { parse_mode: "Markdown", reply_markup: mainKeyboard() });
  }
  if (data === "send_otp") {
    return bot.sendMessage(chatId, "কোন নিজের/অনুমোদিত সার্ভিসের জন্য OTP পাঠাবেন?", {
      reply_markup: serviceKeyboard()
    });
  }
  if (data.startsWith("service:")) {
    const service = services.find(s => s.id === data.split(":")[1]);
    if (!service) return;
    sessions.set(chatId, { step: "phone", service: service.label });
    return bot.sendMessage(chatId,
      `*${service.label}* নির্বাচিত হয়েছে।\\n\\nআপনার নিজের ফোন নম্বর country code-সহ পাঠান। উদাহরণ: \\`919876543210\\`\\n\\nশুধু নিজের বা OTP পাওয়ার অনুমতি আছে এমন নম্বর ব্যবহার করুন।`,
      { parse_mode: "Markdown" });
  }
});

bot.on("message", async msg => {
  if (!msg.text || msg.text.startsWith("/")) return;
  const chatId = msg.chat.id;
  const session = sessions.get(chatId);
  if (!session) return;

  if (session.step === "phone") {
    let phone;
    try { phone = normalizePhone(msg.text); }
    catch (e) { return bot.sendMessage(chatId, e.message); }

    const last = cooldowns.get(chatId) || 0;
    if (Date.now() - last < RATE_LIMIT_MS) {
      const wait = Math.ceil((RATE_LIMIT_MS - (Date.now() - last)) / 1000);
      return bot.sendMessage(chatId, `নিরাপত্তার জন্য অপেক্ষা করুন: ${wait} সেকেন্ড পরে আবার চেষ্টা করুন।`);
    }

    try {
      await sendOtp(phone);
      cooldowns.set(chatId, Date.now());
      sessions.set(chatId, { ...session, step: "otp", phone });
      return bot.sendMessage(chatId,
        `✅ OTP পাঠানোর অনুরোধ করা হয়েছে।\\nসার্ভিস: *${session.service}*\\nনম্বর: +${phone}\\n\\nআপনার ফোনে পাওয়া OTP এখানে লিখুন। OTP অন্য কারও সঙ্গে শেয়ার করবেন না।`,
        { parse_mode: "Markdown" });
    } catch (err) {
      console.error("MSG91 send error:", err.response?.data || err.message);
      return bot.sendMessage(chatId, "❌ OTP পাঠানো যায়নি। MSG91 credentials, template এবং নম্বর যাচাই করুন।");
    }
  }

  if (session.step === "otp") {
    const otp = msg.text.trim();
    if (!/^\\d{4,8}$/.test(otp)) return bot.sendMessage(chatId, "সঠিক OTP লিখুন (৪–৮ অঙ্ক)।");
    try {
      const result = await verifyOtp(session.phone, otp);
      sessions.delete(chatId);
      const status = String(result?.type || result?.message || result?.status || "verification response");
      return bot.sendMessage(chatId, `MSG91 verification response: ${status}`);
    } catch (err) {
      console.error("MSG91 verify error:", err.response?.data || err.message);
      return bot.sendMessage(chatId, "❌ OTP যাচাই করা যায়নি। কোডটি সঠিক ও মেয়াদের মধ্যে আছে কি না দেখুন।");
    }
  }
});

bot.on("polling_error", err => console.error("Telegram polling error:", err.message));
console.log("HR HABIB MSG91 OTP bot is running.");
