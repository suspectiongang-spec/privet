exports.handler = async function handler(event) {
  "use strict";

  var headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  };

  if (event.httpMethod !== "POST") {
    console.warn("[send-telegram] invalid method:", event.httpMethod);
    return {
      statusCode: 405,
      headers: headers,
      body: JSON.stringify({ error: "Method Not Allowed" }),
    };
  }

  try {
    console.log("[send-telegram] runtime node version:", process.version);
    console.log("[send-telegram] request method:", event.httpMethod);
    console.log("[send-telegram] request headers:", event.headers || {});
    console.log("[send-telegram] raw body:", event.body || "");

    var payload;
    try {
      payload = JSON.parse(event.body || "{}");
    } catch (parseError) {
      console.error("[send-telegram] invalid JSON body:", parseError);
      return {
        statusCode: 400,
        headers: headers,
        body: JSON.stringify({ error: "Invalid JSON body" }),
      };
    }

    var token = process.env.TELEGRAM_TOKEN;
    var chatId = process.env.TELEGRAM_CHAT_ID;

    console.log("[send-telegram] payload received:", payload);
    console.log("[send-telegram] TELEGRAM_TOKEN present:", Boolean(token));
    console.log("[send-telegram] TELEGRAM_CHAT_ID present:", Boolean(chatId));

    if (!token || !chatId) {
      console.error("[send-telegram] missing required env vars");
      return {
        statusCode: 500,
        headers: headers,
        body: JSON.stringify({ error: "Missing TELEGRAM_TOKEN or TELEGRAM_CHAT_ID" }),
      };
    }

    var telegramUrl = "https://api.telegram.org/bot" + token + "/sendMessage";
    var telegramPayload = {
      chat_id: chatId,
      text: buildTelegramMessage(payload),
      parse_mode: "HTML",
      disable_web_page_preview: true,
    };

    console.log("[send-telegram] telegram request url:", telegramUrl.replace(token, "[redacted-token]"));
    console.log("[send-telegram] telegram request body:", {
      chat_id_present: Boolean(chatId),
      text: telegramPayload.text,
      parse_mode: telegramPayload.parse_mode,
    });

    var telegramResponse = await fetch(telegramUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(telegramPayload),
    });

    var telegramRaw = await telegramResponse.text();
    console.log("[send-telegram] telegram status:", telegramResponse.status);
    console.log("[send-telegram] telegram raw response:", telegramRaw);

    if (!telegramResponse.ok) {
      console.error("[send-telegram] telegram API returned non-200");
      return {
        statusCode: 502,
        headers: headers,
        body: JSON.stringify({
          error: "Telegram send failed",
          details: telegramRaw,
        }),
      };
    }

    return {
      statusCode: 200,
      headers: headers,
      body: JSON.stringify({ message: "Success" }),
    };
  } catch (error) {
    console.error("[send-telegram] fatal error:", error);
    return {
      statusCode: 500,
      headers: headers,
      body: JSON.stringify({
        error: error && error.message ? error.message : "Internal Server Error",
      }),
    };
  }
};

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildTelegramMessage(payload) {
  var services = Array.isArray(payload.services) && payload.services.length
    ? payload.services.join(", ")
    : "—";
  var dateTime = payload.date && payload.time ? payload.date + " " + payload.time : (payload.date || "—");

  return [
    "<b>✨ Новая заявка с сайта</b>",
    "",
    "<b>Имя:</b> " + escapeHtml(payload.name || "—"),
    "<b>Телефон:</b> " + escapeHtml(payload.phone || "—"),
    "<b>Услуга:</b> " + escapeHtml(services),
    "<b>Дата:</b> " + escapeHtml(dateTime),
  ].join("\n");
}
