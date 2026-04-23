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
    "<b>Комментарий:</b> " + escapeHtml(payload.comment || "—"),
  ].join("\n");
}

module.exports = async function handler(req, res) {
  "use strict";

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method Not Allowed" });
    return;
  }

  try {
    var payload = req.body || {};
    var token = process.env.TELEGRAM_TOKEN;
    var chatId = process.env.TELEGRAM_CHAT_ID;

    console.log("[send-telegram] request method:", req.method);
    console.log("[send-telegram] payload received:", payload);
    console.log("[send-telegram] TELEGRAM_TOKEN present:", Boolean(token));
    console.log("[send-telegram] TELEGRAM_CHAT_ID present:", Boolean(chatId));

    if (!token || !chatId) {
      console.error("[send-telegram] missing required env vars");
      res.status(500).json({ error: "Missing TELEGRAM_TOKEN or TELEGRAM_CHAT_ID" });
      return;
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
      res.status(502).json({
        error: "Telegram send failed",
        details: telegramRaw,
      });
      return;
    }

    res.status(200).json({ message: "Success" });
  } catch (error) {
    console.error("[send-telegram] fatal error:", error);
    res.status(500).json({
      error: error && error.message ? error.message : "Internal Server Error",
    });
  }
};
