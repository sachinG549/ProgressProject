/* ============================================================
   365 Days of Progress — app.js
   All data stored in localStorage under key "progress365"
   Day 1 = March 19, 2026
   ============================================================ */

(() => {
  'use strict';

  // ── Config ──
  const START_DATE = new Date(2026, 2, 19); // March 19, 2026
  const TOTAL_DAYS = 365;
  const STORAGE_KEY = 'progress365';

  // ── DOM refs ──
  const $  = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  const calendarGrid  = $('#calendarGrid');
  const monthTitle    = $('#monthTitle');
  const prevMonthBtn  = $('#prevMonth');
  const nextMonthBtn  = $('#nextMonth');
  const modalOverlay  = $('#modalOverlay');
  const modal         = $('#modal');
  const modalClose    = $('#modalClose');
  const modalTitle    = $('#modalTitle');
  const modalDate     = $('#modalDate');
  const progressForm  = $('#progressForm');
  const searchInput   = $('#searchInput');

  // Stat elements
  const statDay       = $('#statDay');
  const statCompleted = $('#statCompleted');
  const statStreak    = $('#statStreak');
  const statLaughs    = $('#statLaughs');

  // Form fields
  const fieldDid      = $('#fieldDid');
  const fieldLearned  = $('#fieldLearned');
  const fieldGratitude = $('#fieldGratitude');
  const fieldLaugh    = $('#fieldLaugh');
  const fieldExercise = $('#fieldExercise');
  const fieldMindful  = $('#fieldMindful');
  const fieldWater    = $('#fieldWater');
  const fieldDetox    = $('#fieldDetox');
  const sleepStars    = $('#sleepStars');
  const moodPicker    = $('#moodPicker');

  // ── State ──
  let data = {};       // { "1": { did, learned, ... }, "2": {...} }
  let currentDay = null;
  let currentMonth = 0; // Month index being viewed (0-11 relative to the challenge months)

  // ── Helpers ──
  function daysBetween(a, b) {
    const msPerDay = 86400000;
    return Math.floor((b - a) / msPerDay);
  }

  function getDayNumber(date) {
    return daysBetween(START_DATE, date) + 1;
  }

  function getDateForDay(dayNum) {
    const d = new Date(START_DATE);
    d.setDate(d.getDate() + dayNum - 1);
    return d;
  }

  function todayDayNumber() {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return getDayNumber(now);
  }

  function formatDate(d) {
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }

  function shortDate(d) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function monthYearLabel(d) {
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  // ── Storage ──
  function load() {
    try {
      data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch { data = {}; }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  // ── Build unique months for the challenge period ──
  function getChallengeMonths() {
    const months = [];
    const seen = new Set();
    for (let i = 1; i <= TOTAL_DAYS; i++) {
      const d = getDateForDay(i);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!seen.has(key)) {
        seen.add(key);
        months.push({ year: d.getFullYear(), month: d.getMonth() });
      }
    }
    return months;
  }

  const challengeMonths = getChallengeMonths();

  // Figure out which month index "today" falls in
  function getInitialMonthIndex() {
    const today = todayDayNumber();
    const td = getDateForDay(Math.min(Math.max(today, 1), TOTAL_DAYS));
    const key = `${td.getFullYear()}-${td.getMonth()}`;
    const idx = challengeMonths.findIndex(m => `${m.year}-${m.month}` === key);
    return idx >= 0 ? idx : 0;
  }

  // ── Render calendar for current month ──
  function renderCalendar() {
    const m = challengeMonths[currentMonth];
    const d = new Date(m.year, m.month, 1);
    monthTitle.textContent = monthYearLabel(d);

    calendarGrid.innerHTML = '';
    const today = todayDayNumber();

    for (let dayNum = 1; dayNum <= TOTAL_DAYS; dayNum++) {
      const dayDate = getDateForDay(dayNum);
      if (dayDate.getFullYear() !== m.year || dayDate.getMonth() !== m.month) continue;

      const card = document.createElement('div');
      card.className = 'day-card';
      card.dataset.day = dayNum;

      const isFuture = dayNum > today;
      const isToday = dayNum === today;
      const isLogged = !!data[dayNum];
      const isMissed = !isLogged && dayNum < today;

      if (isToday) card.classList.add('today');
      if (isFuture) card.classList.add('future');
      if (isLogged) card.classList.add('logged');
      if (isMissed) card.classList.add('missed');

      let inner = `<span class="day-number">${dayNum}</span>
                    <span class="day-date">${shortDate(dayDate)}</span>`;
      if (isLogged && data[dayNum].mood) {
        inner += `<span class="day-mood">${data[dayNum].mood}</span>`;
      }
      card.innerHTML = inner;

      if (!isFuture) {
        card.addEventListener('click', () => openModal(dayNum));
      }

      calendarGrid.appendChild(card);
    }

    applyFilters();

    prevMonthBtn.disabled = currentMonth === 0;
    nextMonthBtn.disabled = currentMonth === challengeMonths.length - 1;
    prevMonthBtn.style.opacity = currentMonth === 0 ? '0.3' : '1';
    nextMonthBtn.style.opacity = currentMonth === challengeMonths.length - 1 ? '0.3' : '1';
  }

  // ── Stats ──
  function updateStats() {
    const today = todayDayNumber();
    statDay.textContent = Math.max(1, Math.min(today, TOTAL_DAYS));

    const logged = Object.keys(data).length;
    statCompleted.textContent = logged;

    // Streak
    let streak = 0;
    for (let d = Math.min(today, TOTAL_DAYS); d >= 1; d--) {
      if (data[d]) streak++;
      else break;
    }
    statStreak.textContent = streak;

    // Laughs
    let laughs = 0;
    for (const k in data) { if (data[k].laugh) laughs++; }
    statLaughs.textContent = laughs;
  }

  // ── Modal ──
  let selectedSleep = 0;
  let selectedMood = '';

  function openModal(dayNum) {
    currentDay = dayNum;
    const dayDate = getDateForDay(dayNum);
    modalTitle.textContent = `Day ${dayNum}`;
    modalDate.textContent = formatDate(dayDate);

    const entry = data[dayNum] || {};

    fieldDid.value = entry.did || '';
    fieldLearned.value = entry.learned || '';
    fieldGratitude.value = entry.gratitude || '';
    fieldLaugh.checked = !!entry.laugh;
    fieldExercise.checked = !!entry.exercise;
    fieldMindful.checked = !!entry.mindful;
    fieldWater.checked = !!entry.water;
    fieldDetox.checked = !!entry.detox;

    selectedSleep = entry.sleep || 0;
    renderStars();

    selectedMood = entry.mood || '';
    renderMoods();

    updateToggleCards();

    modalOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modalOverlay.classList.remove('open');
    document.body.style.overflow = '';
    currentDay = null;
  }

  function renderStars() {
    sleepStars.querySelectorAll('.star').forEach(s => {
      s.classList.toggle('active', parseInt(s.dataset.value) <= selectedSleep);
    });
  }

  function renderMoods() {
    moodPicker.querySelectorAll('.mood-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mood === selectedMood);
    });
  }

  function updateToggleCards() {
    document.querySelectorAll('.toggle-card').forEach(card => {
      const input = card.querySelector('input[type="checkbox"]');
      card.classList.toggle('checked', input.checked);
    });
  }

  // ── Event Listeners ──
  prevMonthBtn.addEventListener('click', () => {
    if (currentMonth > 0) { currentMonth--; renderCalendar(); }
  });
  nextMonthBtn.addEventListener('click', () => {
    if (currentMonth < challengeMonths.length - 1) { currentMonth++; renderCalendar(); }
  });

  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  // Stars
  sleepStars.addEventListener('click', (e) => {
    const star = e.target.closest('.star');
    if (star) { selectedSleep = parseInt(star.dataset.value); renderStars(); }
  });

  // Mood
  moodPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.mood-btn');
    if (btn) { selectedMood = btn.dataset.mood; renderMoods(); }
  });

  // Toggle cards visual update
  document.querySelectorAll('.toggle-card input[type="checkbox"]').forEach(input => {
    input.addEventListener('change', updateToggleCards);
  });

  // Filter buttons
  $$('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyFilters();
    });
  });

  // Search
  searchInput.addEventListener('input', applyFilters);

  function applyFilters() {
    const filter = document.querySelector('.filter-btn.active')?.dataset.filter || 'all';
    const query = searchInput.value.trim().toLowerCase();
    const today = todayDayNumber();

    calendarGrid.querySelectorAll('.day-card').forEach(card => {
      const dayNum = parseInt(card.dataset.day);
      const isLogged = !!data[dayNum];
      const isToday = dayNum === today;
      let show = true;

      if (filter === 'logged') show = isLogged;
      else if (filter === 'missed') show = !isLogged && dayNum < today;
      else if (filter === 'today') show = isToday;

      if (show && query) {
        const dayStr = `day ${dayNum}`;
        const dateStr = shortDate(getDateForDay(dayNum)).toLowerCase();
        const entryText = data[dayNum] ? JSON.stringify(data[dayNum]).toLowerCase() : '';
        show = dayStr.includes(query) || dateStr.includes(query) || entryText.includes(query);
      }

      card.classList.toggle('hidden', !show);
    });
  }

  // Save form
  progressForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (currentDay === null) return;

    data[currentDay] = {
      did: fieldDid.value.trim(),
      learned: fieldLearned.value.trim(),
      gratitude: fieldGratitude.value.trim(),
      laugh: fieldLaugh.checked,
      exercise: fieldExercise.checked,
      mindful: fieldMindful.checked,
      water: fieldWater.checked,
      detox: fieldDetox.checked,
      sleep: selectedSleep,
      mood: selectedMood,
    };

    // Remove entry if everything is empty
    const entry = data[currentDay];
    const hasContent = entry.did || entry.learned || entry.gratitude || entry.laugh || entry.exercise || entry.mindful || entry.water || entry.detox || entry.sleep || entry.mood;
    if (!hasContent) {
      delete data[currentDay];
    }

    save();
    updateStats();
    renderCalendar();

    // Visual feedback
    const btn = $('#btnSave');
    btn.textContent = '✅ Saved!';
    btn.classList.add('saved');
    setTimeout(() => {
      btn.textContent = '💾 Save Progress';
      btn.classList.remove('saved');
      closeModal();
    }, 900);
  });

  // ── Init ──
  load();
  currentMonth = getInitialMonthIndex();
  renderCalendar();
  updateStats();

})();
