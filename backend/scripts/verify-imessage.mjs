import "dotenv/config";

const phoneNumber = process.env.PHONE_NUMBER;

if (!phoneNumber) {
  throw new Error("PHONE_NUMBER is missing in backend/.env");
}

const response = await fetch("http://127.0.0.1:4000/api/messaging/test", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    channel: "imessage",
    to: phoneNumber,
    message: "ClipGuard verification: this is a live iMessage test from the backend.",
  }),
});

const rawBody = await response.text();

console.log(
  JSON.stringify(
    {
      statusCode: response.status,
      body: tryParse(rawBody),
    },
    null,
    2,
  ),
);

function tryParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
