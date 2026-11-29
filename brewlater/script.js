"use strict";

const excuses = [
  "Hâlâ uyanıyorum",
  "Pazartesi algılandı",
  "Motivasyon aranıyor",
  "Kahve makinesinin kahveye ihtiyacı var",
  "Çekirdekler güncelleniyor",
  "Fincan duygusal olarak hazır değil",
  "Demleme toplantısı sürüyor",
  "Lütfen kahvaltıdan sonra deneyin",
];

const progressStates = [
  { percent: 12, message: "Fincan uyumluluğu kontrol ediliyor…", sound: "tick" },
  { percent: 31, message: "Bahaneler ısıtılıyor…", sound: "tick" },
  { percent: 58, message: "Çekirdeklerle pazarlık ediliyor…", sound: "shuffle" },
  { percent: 87, message: "Neredeyse kesin demleniyor…", sound: "tick" },
];

const TOTAL_ATTEMPTS = 10;
const DROP_ATTEMPT = 5;

const elements = {
  machineWrap: document.querySelector("#machineWrap"),
  machineMood: document.querySelector("#machineMood"),
  progressScreen: document.querySelector(".progress-screen"),
  progressTrack: document.querySelector("#progressTrack"),
  progressFill: document.querySelector("#progressFill"),
  screenKicker: document.querySelector("#screenKicker"),
  statusMessage: document.querySelector("#statusMessage"),
  attemptCount: document.querySelector("#attemptCount"),
  attemptsRemaining: document.querySelector("#attemptsRemaining"),
  attemptLog: document.querySelector("#attemptLog"),
  emptyLog: document.querySelector("#emptyLog"),
  brewButton: document.querySelector("#brewButton"),
  brewButtonLabel: document.querySelector("#brewButton span:nth-child(2)"),
  soundButton: document.querySelector("#soundButton"),
  soundIcon: document.querySelector("#soundIcon"),
  soundLabel: document.querySelector("#soundLabel"),
  resetButton: document.querySelector("#resetButton"),
  announcement: document.querySelector("#announcement"),
};

const state = {
  attempts: 0,
  brewing: false,
  soundEnabled: true,
  previousExcuse: "",
};

let activeController = null;
let audioContext = null;

const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

function wait(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    const handleAbort = () => {
      window.clearTimeout(timeoutId);
      reject(new DOMException("Demleme iptal edildi", "AbortError"));
    };

    const timeoutId = window.setTimeout(() => {
      signal.removeEventListener("abort", handleAbort);
      resolve();
    }, milliseconds);

    signal.addEventListener("abort", handleAbort, { once: true });
  });
}

function getStepDuration() {
  return reducedMotionQuery.matches ? 220 : 620;
}

function setProgress(percent, accessibleLabel) {
  elements.progressTrack.dataset.progress = String(percent);
  elements.progressTrack.setAttribute("aria-valuenow", String(percent));
  elements.progressTrack.setAttribute("aria-valuetext", accessibleLabel);
}

function updateAttemptDisplay() {
  const remaining = Math.max(TOTAL_ATTEMPTS - state.attempts, 0);
  elements.attemptCount.textContent = `${state.attempts} / ${TOTAL_ATTEMPTS}`;
  elements.attemptsRemaining.textContent = `${remaining} rica kaldı`;
}

function chooseExcuse() {
  const availableExcuses = excuses.filter((excuse) => excuse !== state.previousExcuse);
  const choice = availableExcuses[Math.floor(Math.random() * availableExcuses.length)];
  state.previousExcuse = choice;
  return choice;
}

function addLogEntry(attempt, message, extraClass = "") {
  elements.emptyLog?.remove();

  const item = document.createElement("li");
  item.dataset.attempt = String(attempt).padStart(2, "0");
  item.textContent = message;

  if (extraClass) {
    item.classList.add(extraClass);
  }

  elements.attemptLog.prepend(item);
}

function announce(message) {
  elements.announcement.textContent = "";
  window.requestAnimationFrame(() => {
    elements.announcement.textContent = message;
  });
}

function getAudioContext() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      return null;
    }

    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    void audioContext.resume();
  }

  return audioContext;
}

function playTone(frequency, duration, options = {}) {
  if (!state.soundEnabled) {
    return;
  }

  const context = getAudioContext();

  if (!context) {
    return;
  }

  const startTime = context.currentTime + (options.delay ?? 0);
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = options.type ?? "square";
  oscillator.frequency.setValueAtTime(frequency, startTime);

  if (options.endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(options.endFrequency, startTime + duration);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(options.volume ?? 0.035, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.02);
}

function playGeneratedSound(name) {
  const sounds = {
    start() {
      playTone(165, 0.1, { type: "square", volume: 0.028 });
      playTone(220, 0.13, { type: "square", delay: 0.09, volume: 0.026 });
    },
    tick() {
      playTone(460, 0.055, { type: "sine", volume: 0.024 });
    },
    shuffle() {
      playTone(130, 0.18, { type: "sawtooth", endFrequency: 105, volume: 0.018 });
    },
    denied() {
      playTone(210, 0.15, { type: "square", volume: 0.025 });
      playTone(150, 0.22, { type: "square", delay: 0.13, volume: 0.025 });
    },
    drop() {
      playTone(720, 0.08, { type: "sine", volume: 0.032 });
      playTone(340, 0.12, { type: "sine", delay: 0.7, volume: 0.022 });
    },
    success() {
      playTone(262, 0.2, { type: "triangle", volume: 0.035 });
      playTone(330, 0.2, { type: "triangle", delay: 0.16, volume: 0.035 });
      playTone(392, 0.3, { type: "triangle", delay: 0.32, volume: 0.04 });
    },
    reset() {
      playTone(320, 0.12, { type: "sine", endFrequency: 180, volume: 0.024 });
    },
    toggle() {
      playTone(520, 0.08, { type: "sine", volume: 0.02 });
    },
  };

  sounds[name]?.();
}

function setBrewingUi(isBrewing) {
  state.brewing = isBrewing;
  elements.brewButton.disabled = isBrewing || state.attempts >= TOTAL_ATTEMPTS;
  elements.brewButton.classList.toggle("is-busy", isBrewing);
  elements.brewButton.setAttribute("aria-busy", String(isBrewing));
  elements.machineWrap.classList.toggle("is-brewing", isBrewing);
  elements.progressScreen.classList.toggle("is-working", isBrewing);

  if (isBrewing) {
    elements.brewButtonLabel.textContent = "Makine düşünüyor…";
  } else if (state.attempts >= TOTAL_ATTEMPTS) {
    elements.brewButtonLabel.textContent = "Kahve hazır";
  } else {
    elements.brewButtonLabel.textContent = "Kahve Yap";
  }
}

async function brewCoffee() {
  if (state.brewing || state.attempts >= TOTAL_ATTEMPTS) {
    return;
  }

  const controller = new AbortController();
  activeController = controller;
  state.attempts += 1;

  updateAttemptDisplay();
  setBrewingUi(true);
  elements.progressScreen.classList.remove("is-denied", "is-success");
  elements.screenKicker.textContent = "DEMLEME DÖNGÜSÜ / GÜYA";
  elements.machineMood.textContent = "Ruh hali: rol yapıyor";
  playGeneratedSound("start");

  try {
    for (const progressState of progressStates) {
      elements.statusMessage.textContent = progressState.message;
      setProgress(progressState.percent, progressState.message.replace("…", ""));
      playGeneratedSound(progressState.sound);
      await wait(getStepDuration(), controller.signal);
    }

    const currentAttempt = state.attempts;

    if (currentAttempt === TOTAL_ATTEMPTS) {
      elements.machineWrap.classList.remove("has-drop");
      elements.machineWrap.classList.add("is-success");
      elements.progressScreen.classList.add("is-success");
      elements.screenKicker.textContent = "İTAAT SAĞLANDI";
      elements.statusMessage.textContent = "Peki. Al kahveni.";
      elements.machineMood.textContent = "Ruh hali: derinden rahatsız edilmiş";
      setProgress(100, "Kahve sonunda hazır");
      addLogEntry(currentAttempt, "Peki. Al kahveni.", "success-entry");
      playGeneratedSound("success");
      announce("Onuncu deneme başarılı. Peki. Al kahveni. Fincan dolu.");
      return;
    }

    const excuse = chooseExcuse();
    elements.progressScreen.classList.add("is-denied");
    elements.screenKicker.textContent = currentAttempt === DROP_ATTEMPT ? "MİNİMUM EMEK MODU" : "DEMLEME ERTELENDİ";
    elements.statusMessage.textContent = excuse;
    elements.machineMood.textContent = currentAttempt === DROP_ATTEMPT ? "Ruh hali: teknik olarak yardımcı" : "Ruh hali: göz temasından kaçıyor";
    setProgress(92, `Demleme durdu. ${excuse}`);

    if (currentAttempt === DROP_ATTEMPT) {
      elements.machineWrap.classList.add("has-drop");
      addLogEntry(currentAttempt, excuse, "drop-entry");
      playGeneratedSound("drop");
      announce(`Deneme ${currentAttempt}: ${excuse}. Makine tam bir damla verdi.`);
    } else {
      addLogEntry(currentAttempt, excuse);
      playGeneratedSound("denied");
      announce(`Deneme ${currentAttempt}: ${excuse}. Kahve yapılmadı.`);
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      console.error("Makine beklenmedik bir bahane buldu:", error);
      elements.statusMessage.textContent = "Beklenmedik bahane algılandı";
      announce("Demleme beklenmedik bir hata yüzünden durdu.");
    }
  } finally {
    if (activeController === controller) {
      activeController = null;
      setBrewingUi(false);
    }
  }
}

function resetMachine() {
  if (activeController) {
    activeController.abort();
    activeController = null;
  }

  state.attempts = 0;
  state.brewing = false;
  state.previousExcuse = "";

  elements.machineWrap.classList.remove("is-brewing", "has-drop", "is-success");
  elements.progressScreen.classList.remove("is-working", "is-denied", "is-success");
  elements.screenKicker.textContent = "HAZIR / İSTEKSİZ";
  elements.statusMessage.textContent = "Makine mevcut. Çalışma ahlakı kayıp.";
  elements.machineMood.textContent = "Ruh hali: ulaşılamıyor";
  elements.attemptLog.replaceChildren();

  const emptyItem = document.createElement("li");
  emptyItem.className = "empty-log";
  emptyItem.id = "emptyLog";
  emptyItem.textContent = "Henüz bahane kaydedilmedi.";
  elements.attemptLog.append(emptyItem);
  elements.emptyLog = emptyItem;

  setProgress(0, "Başlamayı bekliyor");
  updateAttemptDisplay();
  setBrewingUi(false);
  playGeneratedSound("reset");
  announce("Kahve makinesi sıfırlandı. Denemeler sıfıra döndü.");
}

function toggleSound() {
  if (state.soundEnabled) {
    playGeneratedSound("toggle");
    state.soundEnabled = false;
  } else {
    state.soundEnabled = true;
    playGeneratedSound("toggle");
  }

  elements.soundButton.setAttribute("aria-pressed", String(state.soundEnabled));
  elements.soundButton.setAttribute(
    "aria-label",
    state.soundEnabled ? "Sesleri kapat" : "Sesleri aç",
  );
  elements.soundIcon.textContent = state.soundEnabled ? "♪" : "×";
  elements.soundLabel.textContent = state.soundEnabled ? "Ses açık" : "Ses kapalı";
  announce(`Ses ${state.soundEnabled ? "açıldı" : "kapandı"}.`);
}

elements.brewButton.addEventListener("click", () => {
  void brewCoffee();
});
elements.resetButton.addEventListener("click", resetMachine);
elements.soundButton.addEventListener("click", toggleSound);

updateAttemptDisplay();
setProgress(0, "Başlamayı bekliyor");
