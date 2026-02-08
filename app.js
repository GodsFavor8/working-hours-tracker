/**
 * Inclusifund Working Hours Tracker
 */

// --- Constants ---
const STORAGE_KEY_HISTORY = 'inclusifund_history';
const STORAGE_KEY_STATE = 'inclusifund_state';
const STORAGE_KEY_SETTINGS = 'inclusifund_settings';

// --- State ---
let currentState = {
    isClockedIn: false,
    startTime: null,
    timerIntervalId: null
};

let settings = {
    hourlyRate: 3,
    currency: 'USD'
};

// --- DOM Elements ---
const els = {
    timeDisplay: document.getElementById('timeDisplay'),
    dateDisplay: document.getElementById('dateDisplay'),
    liveEarningsDisplay: document.getElementById('liveEarningsDisplay'),
    statusIndicator: document.getElementById('statusIndicator'),
    statusText: document.getElementById('statusText'),
    mainBtn: document.getElementById('mainBtn'),
    historyList: document.getElementById('historyList'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),
    currencyInput: document.getElementById('currencyInput'),
    rateInput: document.getElementById('rateInput')
};

// --- Initialization ---
function init() {
    loadSettings();
    loadState();
    loadHistory();
    updateDateDisplay();

    els.mainBtn.addEventListener('click', toggleClock);
    els.clearHistoryBtn.addEventListener('click', clearHistory);
    els.currencyInput.addEventListener('input', saveSettingsFromUI);
    els.rateInput.addEventListener('input', saveSettingsFromUI);

    initBubbles();
    window.addEventListener('resize', resizeCanvas);

    setInterval(updateDateDisplay, 60000);

    if (currentState.isClockedIn && currentState.startTime) {
        startUiTimer();
        updateUiState(true);
    } else {
        els.liveEarningsDisplay.textContent = formatCurrency(0);
        updateUiState(false);
    }
}

// --- Bubbles System (Simple Transparent) ---
const canvas = document.getElementById('bubbleCanvas');
const ctx = canvas.getContext('2d');
let bubbles = [];
let mouse = { x: null, y: null };

function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
});

canvas.addEventListener('click', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;

    // Check pops
    for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        const dist = Math.hypot(mouse.x - b.x, mouse.y - b.y);
        if (dist < b.size + 10) {
            popBubble(i);
        }
    }
});

class Bubble {
    constructor() { this.reset(); }

    reset() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 20 + 10;
        this.speedX = (Math.random() - 0.5) * 1;
        this.speedY = (Math.random() - 0.5) * 1;
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;

        if (this.x < 0 || this.x > canvas.width) this.speedX *= -1;
        if (this.y < 0 || this.y > canvas.height) this.speedY *= -1;

        // Mouse Attraction
        if (mouse.x != null) {
            const dx = mouse.x - this.x;
            const dy = mouse.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 200) {
                this.x += dx * 0.01;
                this.y += dy * 0.01;
            }
        }
    }

    draw() {
        // Transparent bubble body
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fill();

        // Stroke outline
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Shine
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc(this.x - this.size * 0.3, this.y - this.size * 0.3, this.size * 0.2, 0, Math.PI * 2);
        ctx.fill();
    }
}

function initBubbles() {
    resizeCanvas();
    for (let i = 0; i < 30; i++) bubbles.push(new Bubble());
    animateBubbles();
}

function animateBubbles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    bubbles.forEach(b => { b.update(); b.draw(); });
    requestAnimationFrame(animateBubbles);
}

function popBubble(index) {
    bubbles.splice(index, 1);
    setTimeout(() => bubbles.push(new Bubble()), 500);
}

function updateTheme(isWorking) {
    if (isWorking) document.body.classList.add('work-mode');
    else document.body.classList.remove('work-mode');
}

// --- Logic ---
function toggleClock() {
    if (currentState.isClockedIn) clockOut();
    else clockIn();
}

function clockIn() {
    const now = new Date();
    currentState.isClockedIn = true;
    currentState.startTime = now.getTime();
    saveState();
    updateUiState(true);
    startUiTimer();
}

function clockOut() {
    const endTime = new Date();
    const startTime = new Date(currentState.startTime);
    const durationMs = endTime - startTime;
    const earned = calculateEarnings(durationMs, settings.hourlyRate);

    const entry = {
        id: Date.now(),
        startTime: startTime.getTime(),
        endTime: endTime.getTime(),
        durationMs: durationMs,
        earned: earned,
        rateUsed: settings.hourlyRate,
        currencyUsed: settings.currency
    };

    addHistoryEntry(entry);
    currentState.isClockedIn = false;
    currentState.startTime = null;
    stopUiTimer();
    saveState();
    updateUiState(false);
    resetTimerDisplay();
}

function startUiTimer() {
    if (currentState.timerIntervalId) clearInterval(currentState.timerIntervalId);
    updateTimerDisplay();
    currentState.timerIntervalId = setInterval(updateTimerDisplay, 1000);
}

function stopUiTimer() {
    if (currentState.timerIntervalId) {
        clearInterval(currentState.timerIntervalId);
        currentState.timerIntervalId = null;
    }
}

function updateTimerDisplay() {
    if (!currentState.startTime) return;
    const now = new Date().getTime();
    const diff = now - currentState.startTime;
    els.timeDisplay.textContent = formatDuration(diff);
    const currentEarned = calculateEarnings(diff, settings.hourlyRate);
    els.liveEarningsDisplay.textContent = "Current: " + formatCurrency(currentEarned);
}

function resetTimerDisplay() {
    els.timeDisplay.textContent = "00:00:00";
    els.liveEarningsDisplay.textContent = formatCurrency(0);
}

function updateUiState(isClockedIn) {
    updateTheme(isClockedIn);
    if (isClockedIn) {
        els.statusIndicator.classList.add('active');
        els.statusText.textContent = "Currently Working";
        els.mainBtn.textContent = "Clock Out";
        els.mainBtn.classList.add('clock-out');
    } else {
        els.statusIndicator.classList.remove('active');
        els.statusText.textContent = "Out of Office";
        els.mainBtn.textContent = "Clock In";
        els.mainBtn.classList.remove('clock-out');
    }
}

function updateDateDisplay() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    els.dateDisplay.textContent = new Date().toLocaleDateString('en-US', options);
}

function calculateEarnings(durationMs, rate) {
    const hours = durationMs / (1000 * 60 * 60);
    return (hours * rate);
}

function formatCurrency(amount, currency = settings.currency) {
    return `${currency} ${amount.toFixed(2)}`;
}

// --- Settings ---
function saveSettingsFromUI() {
    settings.currency = els.currencyInput.value.toUpperCase();
    settings.hourlyRate = parseFloat(els.rateInput.value) || 0;
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    renderHistory();
    if (!currentState.isClockedIn) els.liveEarningsDisplay.textContent = formatCurrency(0);
    else updateTimerDisplay();
}

function loadSettings() {
    const saved = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (saved) settings = JSON.parse(saved);
    els.currencyInput.value = settings.currency;
    els.rateInput.value = settings.hourlyRate;
}

// --- History ---
function saveState() {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify({
        isClockedIn: currentState.isClockedIn,
        startTime: currentState.startTime
    }));
}

function loadState() {
    const saved = localStorage.getItem(STORAGE_KEY_STATE);
    if (saved) {
        const parsed = JSON.parse(saved);
        currentState.isClockedIn = parsed.isClockedIn;
        currentState.startTime = parsed.startTime;
    }
}

function addHistoryEntry(entry) {
    let history = getHistory();
    history.unshift(entry);
    localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(history));
    renderHistory();
}

function getHistory() {
    const saved = localStorage.getItem(STORAGE_KEY_HISTORY);
    return saved ? JSON.parse(saved) : [];
}

function loadHistory() { renderHistory(); }

function clearHistory() {
    if (confirm("Clear all history?")) {
        localStorage.removeItem(STORAGE_KEY_HISTORY);
        renderHistory();
    }
}

function renderHistory() {
    const history = getHistory();
    els.historyList.innerHTML = '';
    if (history.length === 0) {
        els.historyList.innerHTML = '<li class="empty-state">No shifts recorded yet.</li>';
        return;
    }
    history.forEach(entry => {
        const li = document.createElement('li');
        li.className = 'history-item';
        const dateStr = new Date(entry.startTime).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const timeStart = new Date(entry.startTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
        const timeEnd = new Date(entry.endTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
        const earnedDiv = entry.earned !== undefined ? `<div class="h-earnings">+ ${formatCurrency(entry.earned, entry.currencyUsed || settings.currency)}</div>` : '';
        li.innerHTML = `
            <div class="h-date"><span>${dateStr}</span><span class="h-time-range">${timeStart} - ${timeEnd}</span></div>
            <div class="h-right"><div class="h-duration">${formatDuration(entry.durationMs)}</div>${earnedDiv}</div>
        `;
        els.historyList.appendChild(li);
    });
}

function formatDuration(ms) {
    const seconds = Math.floor((ms / 1000) % 60);
    const minutes = Math.floor((ms / (1000 * 60)) % 60);
    const hours = Math.floor((ms / (1000 * 60 * 60)));
    const pad = n => n.toString().padStart(2, '0');
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

document.addEventListener('DOMContentLoaded', init);
