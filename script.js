// ==============================
// THEME TOGGLE
// ==============================
const themeToggle = document.getElementById('theme-toggle');
const themeIcon   = document.getElementById('theme-icon');
const html        = document.documentElement;

themeToggle.addEventListener('click', () => {
    html.classList.toggle('dark');
    const isDark = html.classList.contains('dark');
    themeIcon.textContent = isDark ? '☀️' : '🌙';
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    updateChartColors(isDark);
});

// ==============================
// RADAR CHART
// ==============================
let radar;

function initChart(isDark) {
    const ctx        = document.getElementById('skillRadar').getContext('2d');
    const color      = isDark ? 'rgba(0, 210, 255, 0.2)' : 'rgba(0, 210, 255, 0.1)';
    const gridColor  = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
    const labelColor = isDark ? '#94a3b8' : '#475569';

    radar = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: ['Logic', 'Architecture', 'UI/UX', 'Hardware', 'Java/OOP', 'Data Structs'],
            datasets: [{
                label: 'Skill Level',
                data: [90, 85, 80, 95, 88, 85],
                backgroundColor: color,
                borderColor: '#00d2ff',
                pointBackgroundColor: '#00d2ff',
                borderWidth: 2
            }]
        },
        options: {
            maintainAspectRatio: false,
            scales: {
                r: {
                    angleLines: { color: gridColor },
                    grid: { color: gridColor },
                    pointLabels: {
                        color: labelColor,
                        font: { family: 'JetBrains Mono', size: 10, weight: 'bold' }
                    },
                    ticks: { display: false },
                    suggestedMin: 0,
                    suggestedMax: 100
                }
            },
            plugins: { legend: { display: false } }
        }
    });
}

function updateChartColors(isDark) {
    if (!radar) return;
    const gridColor  = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
    const labelColor = isDark ? '#94a3b8' : '#475569';
    radar.options.scales.r.angleLines.color  = gridColor;
    radar.options.scales.r.grid.color        = gridColor;
    radar.options.scales.r.pointLabels.color = labelColor;
    radar.update();
}

// ==============================
// AGE BADGE
// ==============================
const birthDate = new Date("2006-12-25");
const today     = new Date();
let age         = today.getFullYear() - birthDate.getFullYear();
const m         = today.getMonth() - birthDate.getMonth();
if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
document.getElementById("ageLevel").textContent = "LVL_" + age;

// ==============================
// MODAL CLOSE
// ==============================
document.getElementById('return-btn').addEventListener('click', () => {
    document.getElementById('thank-you-screen').classList.add('hidden');
});

// ==============================
// FORM SECURITY + EMAILJS
// ==============================
const EMAILJS_SERVICE_ID  = 'service_tdjnzc5';
const EMAILJS_TEMPLATE_ID = 'template_fj6f1kk';

// Rate limiting — max 3 submissions per 10 minutes
const RATE_LIMIT  = 3;
const RATE_WINDOW = 10 * 60 * 1000;

function checkRateLimit() {
    const now      = Date.now();
    const attempts = JSON.parse(sessionStorage.getItem('form_attempts') || '[]');
    const recent   = attempts.filter(t => now - t < RATE_WINDOW);
    if (recent.length >= RATE_LIMIT) return false;
    recent.push(now);
    sessionStorage.setItem('form_attempts', JSON.stringify(recent));
    return true;
}

// Input sanitizer — strips HTML tags
function sanitize(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
}

// Email validator
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Form validator with inline errors
function validateForm(name, email, message) {
    let valid = true;

    const nameErr    = document.getElementById('name-error');
    const emailErr   = document.getElementById('email-error');
    const messageErr = document.getElementById('message-error');

    [nameErr, emailErr, messageErr].forEach(el => el.classList.add('hidden'));

    if (!name || name.trim().length < 2) {
        nameErr.classList.remove('hidden');
        valid = false;
    }
    if (!email || !isValidEmail(email)) {
        emailErr.classList.remove('hidden');
        valid = false;
    }
    if (!message || message.trim().length < 10) {
        messageErr.classList.remove('hidden');
        valid = false;
    }
    return valid;
}

document.getElementById('contact-form').addEventListener('submit', function (e) {
    e.preventDefault();

    const btn    = document.getElementById('submit-btn');
    const status = document.getElementById('form-status');

    const name    = sanitize(document.getElementById('input-name').value.trim());
    const email   = sanitize(document.getElementById('input-email').value.trim());
    const message = sanitize(document.getElementById('input-message').value.trim());

    if (!validateForm(name, email, message)) return;

    if (!checkRateLimit()) {
        status.textContent = '⚠️ Too many attempts. Please wait a few minutes.';
        status.className   = 'text-center text-sm text-yellow-400';
        status.classList.remove('hidden');
        return;
    }

    document.getElementById('time-field').value = new Date().toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });

    btn.textContent = 'Transmitting...';
    btn.disabled    = true;
    status.classList.add('hidden');

    emailjs.sendForm(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, this)
        .then(() => {
            document.getElementById('thank-you-screen').classList.remove('hidden');
            this.reset();
            btn.textContent = 'Transmit Data';
            btn.disabled    = false;
        })
        .catch((error) => {
            status.textContent = '❌ Transmission failed. Please try again.';
            status.className   = 'text-center text-sm text-red-400';
            status.classList.remove('hidden');
            console.error('EmailJS error:', error);
            btn.textContent = 'Transmit Data';
            btn.disabled    = false;
        });
});

// ==============================
// INIT ON LOAD
// ==============================
window.onload = () => {
    const isDark = localStorage.getItem('theme') !== 'light';
    if (!isDark) {
        html.classList.remove('dark');
        themeIcon.textContent = '🌙';
    }
    initChart(isDark);
};