/**
 * Клиентская логика формы записи.
 *
 * Безопасность:
 * - никаких токенов Telegram на фронтенде;
 * - данные уходят только во внутреннюю серверную функцию;
 * - в localStorage сохраняем только заявки, которые успешно отправились.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "beauty_bookings";
  var form = document.getElementById("booking-form");
  if (!form) return;

  var steps = form.querySelectorAll(".form-step");
  var progressDots = form.querySelectorAll(".step-progress__dot");
  var btnNext = form.querySelectorAll("[data-action='next']");
  var btnBack = form.querySelectorAll("[data-action='back']");
  var phoneInput = document.getElementById("booking-phone");
  var successOverlay = document.getElementById("booking-success");
  var successClose = successOverlay && successOverlay.querySelector("[data-close-success]");
  var submitEndpoint = form.getAttribute("data-submit-endpoint") || "/api/send-telegram";

  var currentStep = 0;
  var hasSubmitted = false;

  function setStep(index) {
    currentStep = Math.max(0, Math.min(index, steps.length - 1));
    for (var i = 0; i < steps.length; i++) {
      steps[i].classList.toggle("is-hidden", i !== currentStep);
      steps[i].setAttribute("aria-hidden", i !== currentStep ? "true" : "false");
    }
    for (var j = 0; j < progressDots.length; j++) {
      progressDots[j].classList.toggle("is-active", j <= currentStep);
    }
  }

  function getSelectedServices() {
    var boxes = form.querySelectorAll('input[name="services"]:checked');
    var list = [];
    for (var i = 0; i < boxes.length; i++) list.push(boxes[i].value);
    return list;
  }

  function digitsOnly(str) {
    return (str || "").replace(/\D/g, "");
  }

  function formatPhoneFromDigits(d) {
    d = digitsOnly(d);
    if (d.startsWith("8")) d = "7" + d.slice(1);
    if (d.length && d[0] !== "7") d = "7" + d;
    d = d.slice(0, 11);
    var rest = d.slice(1);
    if (d.length === 0) return "";
    if (rest.length === 0) return "+7 (";
    if (rest.length <= 3) return "+7 (" + rest;
    if (rest.length <= 6) return "+7 (" + rest.slice(0, 3) + ") " + rest.slice(3);
    if (rest.length <= 8) {
      return "+7 (" + rest.slice(0, 3) + ") " + rest.slice(3, 6) + "-" + rest.slice(6);
    }
    return (
      "+7 (" +
      rest.slice(0, 3) +
      ") " +
      rest.slice(3, 6) +
      "-" +
      rest.slice(6, 8) +
      "-" +
      rest.slice(8, 10)
    );
  }

  function onPhoneInput() {
    if (!phoneInput) return;
    var pos = phoneInput.selectionStart;
    var before = phoneInput.value;
    phoneInput.value = formatPhoneFromDigits(phoneInput.value);
    try {
      if (phoneInput.value.length < before.length) pos--;
      phoneInput.setSelectionRange(pos, pos);
    } catch (e) {
      /* ignore caret errors in some mobile browsers */
    }
  }

  if (phoneInput) {
    phoneInput.addEventListener("input", onPhoneInput);
    phoneInput.addEventListener("focus", function () {
      if (!digitsOnly(phoneInput.value)) phoneInput.value = "+7 (";
    });
    phoneInput.addEventListener("blur", function () {
      if (phoneInput.value === "+7 (" || phoneInput.value === "+7") phoneInput.value = "";
    });
  }

  function getBookingPayload() {
    var services = getSelectedServices();
    var dateEl = form.querySelector("#booking-date");
    var timeEl = form.querySelector("#booking-time");
    var nameEl = form.querySelector("#booking-name");
    var commentEl = form.querySelector("#booking-comment");

    return {
      services: services,
      date: dateEl ? dateEl.value : "",
      time: timeEl ? timeEl.value : "",
      name: nameEl ? nameEl.value.trim() : "",
      phone: phoneInput ? phoneInput.value.trim() : "",
      comment: commentEl ? commentEl.value.trim() : "",
    };
  }

  function saveBookingToLocal(record) {
    var existing = [];
    try {
      existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(existing)) existing = [];
    } catch (e) {
      existing = [];
    }

    existing.push(record);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  }

  /**
   * Отправка только во внутреннюю серверную функцию.
   * Токены остаются на сервере в process.env.
   */
  function sendTelegram(payload) {
    console.log("Данные отправлены, ждем ответ...");
    console.log("[booking-form] endpoint:", submitEndpoint);
    console.log("[booking-form] sending payload to server function:", payload);
    return fetch(submitEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(function (res) {
      return res.text().then(function (rawText) {
        console.log("[booking-form] raw response status:", res.status);
        console.log("[booking-form] raw response body:", rawText);

        var data;
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch (e) {
          data = { error: "Invalid JSON from server", raw: rawText };
        }

        console.log("[booking-form] parsed response:", data);

        if (!res.ok) {
          console.error("[booking-form] server returned non-200", {
            status: res.status,
            statusText: res.statusText,
            data: data,
          });
          throw new Error((data && (data.error || data.details)) || "Не удалось отправить заявку");
        }
        return data;
      });
    });
  }

  function showSuccess() {
    if (!successOverlay || !hasSubmitted) return;
    successOverlay.hidden = false;
    successOverlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function hideSuccess() {
    if (!successOverlay) return;
    successOverlay.hidden = true;
    successOverlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    hasSubmitted = false;
  }

  if (successClose) successClose.addEventListener("click", hideSuccess);
  if (successOverlay) {
    successOverlay.addEventListener("click", function (e) {
      if (e.target === successOverlay) hideSuccess();
    });
  }

  function validateCurrentStep() {
    if (currentStep === 0 && getSelectedServices().length === 0) {
      alert("Выберите хотя бы одну услугу.");
      return false;
    }
    if (currentStep === 1) {
      var dateEl = form.querySelector("#booking-date");
      var timeEl = form.querySelector("#booking-time");
      if (!dateEl || !dateEl.value || !timeEl || !timeEl.value) {
        alert("Укажите дату и время.");
        return false;
      }
    }
    return true;
  }

  for (var n = 0; n < btnNext.length; n++) {
    btnNext[n].addEventListener("click", function () {
      if (!validateCurrentStep()) return;
      if (currentStep < steps.length - 1) setStep(currentStep + 1);
    });
  }

  for (var b = 0; b < btnBack.length; b++) {
    btnBack[b].addEventListener("click", function () {
      if (currentStep > 0) setStep(currentStep - 1);
    });
  }

  var dateInput = form.querySelector("#booking-date");
  if (dateInput) {
    dateInput.min = new Date().toISOString().split("T")[0];
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    if (getSelectedServices().length === 0) {
      alert("Выберите хотя бы одну услугу.");
      setStep(0);
      return;
    }

    var payload = getBookingPayload();
    if (!payload.date || !payload.time) {
      alert("Укажите дату и время.");
      setStep(1);
      return;
    }
    if (!payload.name) {
      alert("Введите имя.");
      setStep(2);
      return;
    }
    if (digitsOnly(payload.phone).length !== 11) {
      alert("Введите телефон полностью: +7 (___) ___-__-__.");
      setStep(2);
      return;
    }

    hasSubmitted = true;

    sendTelegram(payload).then(
      function (responseData) {
        console.log("[booking-form] successful response:", responseData);
        saveBookingToLocal({
          createdAt: new Date().toISOString(),
          services: payload.services,
          date: payload.date,
          time: payload.time,
          name: payload.name,
          phone: payload.phone,
          comment: payload.comment,
          status: "Новая",
        });
        console.log("[booking-form] booking saved to localStorage");
        showSuccess();
        form.reset();
        setStep(0);
      },
      function (err) {
        hasSubmitted = false;
        console.error("[booking-form] send failed:", err);
        alert("Не удалось отправить заявку. Проверьте настройки сервера и попробуйте снова.");
      }
    );
  });

  hideSuccess();
  setStep(0);
})();
