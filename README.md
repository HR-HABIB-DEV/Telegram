# HR HABIB — Telegram + MSG91 OTP Bot

এই বট MSG91-এর OTP API ব্যবহার করে ব্যবহারকারীর **নিজের/অনুমোদিত ফোন নম্বরে** OTP পাঠায় এবং সেই OTP যাচাই করে।

> এটি WhatsApp/Facebook-এর জন্য অস্থায়ী নম্বর সরবরাহ করে না, অন্যের অ্যাকাউন্টের OTP সংগ্রহ করে না, এবং কোনো তৃতীয়-পক্ষের সার্ভিসের verification bypass করার জন্য নয়। MSG91 OTP API নিজে থেকে নতুন ফোন নম্বর ভাড়া/তৈরি করে না।

## Setup

1. Node.js 20 বা নতুন সংস্করণ ইনস্টল করুন।
2. Telegram-এ `@BotFather` দিয়ে bot তৈরি করে token নিন।
3. MSG91 account-এ OTP service/template configure করে API auth key এবং approved template ID নিন।
4. এই project folder-এ `.env.example` কপি করে `.env` নামে রাখুন।
5. `.env`-এ token, MSG91 auth key ও template ID বসান।
6. Terminal-এ চালান:

```bash
npm install
npm start
```

7. Telegram-এ আপনার bot খুলে `/start` পাঠান।

## Environment variables

- `TELEGRAM_BOT_TOKEN`: BotFather token
- `MSG91_AUTH_KEY`: MSG91 auth key
- `MSG91_TEMPLATE_ID`: MSG91-এ অনুমোদিত OTP template ID
- `MSG91_SENDER_ID`: আপনার account-এ প্রয়োজন হলে sender ID
- `DEFAULT_COUNTRY_CODE`: ভবিষ্যৎ phone formatting-এর জন্য; বর্তমানে নম্বর country code-সহ দিতে হবে

## Security notes

- `.env` কখনও GitHub-এ commit করবেন না।
- Bot token বা MSG91 key কারও সঙ্গে শেয়ার করবেন না।
- Production-এ user/chat-based abuse limits, logging redaction এবং consent controls যোগ করুন।
- MSG91-এর account/region অনুযায়ী API access, template ও sender configuration আলাদা হতে পারে। প্রয়োজনে MSG91 dashboard-এর বর্তমান API docs মিলিয়ে নিন।
