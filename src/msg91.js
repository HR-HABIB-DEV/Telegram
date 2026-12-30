const axios = require("axios");

const BASE_URL = "https://control.msg91.com/api/v5/otp";

function config() {
  const { MSG91_AUTH_KEY, MSG91_TEMPLATE_ID } = process.env;
  if (!MSG91_AUTH_KEY || !MSG91_TEMPLATE_ID) {
    throw new Error("MSG91_AUTH_KEY and MSG91_TEMPLATE_ID must be configured in .env");
  }
  return { authKey: MSG91_AUTH_KEY, templateId: MSG91_TEMPLATE_ID };
}

function normalizePhone(input) {
  const digits = String(input || "").replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    throw new Error("Enter a valid phone number with country code, e.g. 919876543210.");
  }
  return digits;
}

async function sendOtp(phone) {
  const { authKey, templateId } = config();
  const mobile = normalizePhone(phone);
  const params = {
    template_id: templateId,
    mobile,
    otp_length: "6",
    otp_expiry: "5"
  };
  if (process.env.MSG91_SENDER_ID) params.sender = process.env.MSG91_SENDER_ID;

  const response = await axios.post(BASE_URL, null, {
    params,
    headers: { authkey: authKey, accept: "application/json" },
    timeout: 15000
  });
  return response.data;
}

async function verifyOtp(phone, otp) {
  const { authKey } = config();
  const mobile = normalizePhone(phone);
  const response = await axios.get(`${BASE_URL}/verify`, {
    params: { mobile, otp: String(otp).trim() },
    headers: { authkey: authKey, accept: "application/json" },
    timeout: 15000
  });
  return response.data;
}

async function resendOtp(phone) {
  const { authKey } = config();
  const mobile = normalizePhone(phone);
  const response = await axios.get(`${BASE_URL}/retry`, {
    params: { mobile, retrytype: "text" },
    headers: { authkey: authKey, accept: "application/json" },
    timeout: 15000
  });
  return response.data;
}

module.exports = { sendOtp, verifyOtp, resendOtp, normalizePhone };
