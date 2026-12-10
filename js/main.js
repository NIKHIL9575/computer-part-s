import {
  MODE_META,
  getComponentsByDifficulty,
  shuffleArray,
  buildOptionsForComponent,
} from './data.js';
import { HardwareViewer } from './viewer.js';
import { soundFX } from './audio.js';
import {
  getSavedPlayerName,
  savePlayerName,
  getLeaderboard,
  addLeaderboardEntry,
  clearLeaderboard,
  formatEntryDate,
} from './leaderboard.js';

const QUESTION_DURATION = 15; // seconds
const BASE_POINTS = 10;
const TIMER_CIRCUMFERENCE = 2 * Math.PI * 20; // r = 20 -> ~125.66

// ============================================================================
// DOM References
// ============================================================================

const el = {
  protocolBanner: document.getElementById('protocol-banner'),
  brandHomeBtn: document.getElementById('brand-home-btn'),
  exitQuizBtn: document.getElementById('exit-quiz-btn'),
  openLeaderboardBtn: document.getElementById('open-leaderboard-btn'),
  soundToggleBtn: document.getElementById('sound-toggle-btn'),
  soundOnIcon: document.getElementById('sound-on-icon'),
  soundOffIcon: document.getElementById('sound-off-icon'),

  viewStart: document.getElementById('view-start'),
  viewQuiz: document.getElementById('view-quiz'),
  viewResults: document.getElementById('view-results'),

  playerNameInput: document.getElementById('player-name-input'),
  startModeBtns: document.querySelectorAll('.start-mode-btn'),

  hudModeBadge: document.getElementById('hud-mode-badge'),
  hudQCurrent: document.getElementById('hud-q-current'),
  hudQTotal: document.getElementById('hud-q-total'),
  hudStreak: document.getElementById('hud-streak'),
  hudProgressFill: document.getElementById('hud-progress-fill'),
  hudScore: document.getElementById('hud-score'),
  hudScoreDelta: document.getElementById('hud-score-delta'),

  timerRingBox: document.getElementById('timer-ring-box'),
  timerProgressCircle: document.getElementById('timer-progress-circle'),
  hudTimerText: document.getElementById('hud-timer-text'),

  viewerContainer: document.getElementById('viewer-container'),
  threeCanvas: document.getElementById('three-canvas'),
  viewerLoader: document.getElementById('viewer-loader'),
  viewerLoaderText: document.getElementById('viewer-loader-text'),
  viewerError: document.getElementById('viewer-error'),
  retryModelBtn: document.getElementById('retry-model-btn'),

  toggleAutorotateBtn: document.getElementById('toggle-autorotate-btn'),
  resetCameraBtn: document.getElementById('reset-camera-btn'),
  angleBtns: document.querySelectorAll('.angle-btn'),
  zoomInBtn: document.getElementById('zoom-in-btn'),
  zoomOutBtn: document.getElementById('zoom-out-btn'),

  optionsList: document.getElementById('options-list'),
  feedbackCard: document.getElementById('feedback-card'),
  feedbackStatusBadge: document.getElementById('feedback-status-badge'),
  feedbackPointsPill: document.getElementById('feedback-points-pill'),
  feedbackAnswerLine: document.getElementById('feedback-answer-line'),
  feedbackExplanation: document.getElementById('feedback-explanation'),
  feedbackClue: document.getElementById('feedback-clue'),
  nextQuestionBtn: document.getElementById('next-question-btn'),

  ratingBadge: document.getElementById('rating-badge'),
  resultsTitle: document.getElementById('results-title'),
  resultsSubtitle: document.getElementById('results-subtitle'),
  resTotalScore: document.getElementById('res-total-score'),
  resScoreBreakdown: document.getElementById('res-score-breakdown'),
  resAccuracy: document.getElementById('res-accuracy'),
  resModeLabel: document.getElementById('res-mode-label'),
  resCorrect: document.getElementById('res-correct'),
  resIncorrect: document.getElementById('res-incorrect'),
  resultsBreakdownList: document.getElementById('results-breakdown-list'),
  resultsLeaderboardMini: document.getElementById('results-leaderboard-mini'),
  resultsFullLbBtn: document.getElementById('results-full-lb-btn'),
  playAgainBtn: document.getElementById('play-again-btn'),
  changeModeBtn: document.getElementById('change-mode-btn'),

  lbModal: document.getElementById('leaderboard-modal'),
  closeLbBtn: document.getElementById('close-leaderboard-btn'),
  lbDoneBtn: document.getElementById('lb-done-btn'),
  lbTabs: document.querySelectorAll('.lb-tab'),
  lbTableBody: document.getElementById('lb-table-body'),
  lbEmptyState: document.getElementById('lb-empty-state'),
  clearLbBtn: document.getElementById('clear-lb-btn'),
};

// ============================================================================
// Game State
// ============================================================================

const state = {
  currentView: 'start',
  mode: 'easy',
  questions: [],
  currentIndex: 0,
  score: 0,
  basePoints: 0,
  bonusPoints: 0,
  correctCount: 0,
  incorrectCount: 0,
  streak: 0,
  answered: false,
  history: [],
  autoRotate: true,
  lastEntryId: null,
  lbFilter: 'all',
  clearArmed: false,
};

let viewer = null;
let timerInterval = null;
let questionDeadline = 0;
let lastWholeSecond = QUESTION_DURATION;

// ============================================================================
// Initialization
// ============================================================================

function init() {
  if (window.location.protocol === 'file:') {
    el.protocolBanner.classList.remove('hidden');
  }

  el.playerNameInput.value = getSavedPlayerName();
  el.playerNameInput.addEventListener('input', (e) => {
    savePlayerName(e.target.value.trim());
  });

  syncSoundIcon();
  bindEvents();
}

function ensureViewer() {
  if (!viewer) {
    viewer = new HardwareViewer(el.viewerContainer, el.threeCanvas);
    viewer.setAutoRotate(state.autoRotate);
  }
  return viewer;
}

function switchView(viewName) {
  state.currentView = viewName;
  el.viewStart.classList.toggle('hidden', viewName !== 'start');
  el.viewQuiz.classList.toggle('hidden', viewName !== 'quiz');
  el.viewResults.classList.toggle('hidden', viewName !== 'results');
  el.exitQuizBtn.classList.toggle('hidden', viewName !== 'quiz');

  if (viewName === 'quiz' && viewer) {
    requestAnimationFrame(() => viewer.resize());
  }
}

function syncSoundIcon() {
  el.soundOnIcon.classList.toggle('hidden', !soundFX.enabled);
  el.soundOffIcon.classList.toggle('hidden', soundFX.enabled);
  el.soundToggleBtn.setAttribute('aria-pressed', String(soundFX.enabled));
}

// ============================================================================
// Event Binding
// ============================================================================

function bindEvents() {
  document.querySelectorAll('.mode-card').forEach((card) => {
    card.addEventListener('click', () => {
      soundFX.playClick();
      startQuiz(card.dataset.mode);
    });
  });

  el.brandHomeBtn.addEventListener('click', () => {
    if (state.currentView !== 'start') {
      stopTimer();
      soundFX.playClick();
      switchView('start');
    }
  });

  el.exitQuizBtn.addEventListener('click', () => {
    stopTimer();
    soundFX.playClick();
    switchView('start');
  });

  el.soundToggleBtn.addEventListener('click', () => {
    soundFX.toggle();
    syncSoundIcon();
  });

  // Viewer Controls
  el.toggleAutorotateBtn.addEventListener('click', () => {
    state.autoRotate = !state.autoRotate;
    el.toggleAutorotateBtn.classList.toggle('active', state.autoRotate);
    viewer?.setAutoRotate(state.autoRotate);
    soundFX.playClick();
  });

  el.resetCameraBtn.addEventListener('click', () => {
    resetViewToDefault();
    soundFX.playClick();
  });

  el.angleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveAngleBtn(btn.dataset.angle);
      viewer?.setAngle(btn.dataset.angle);
      soundFX.playClick();
    });
  });

  el.zoomInBtn.addEventListener('click', () => {
    viewer?.zoomBy(0.8);
  });

  el.zoomOutBtn.addEventListener('click', () => {
    viewer?.zoomBy(1.25);
  });

  el.retryModelBtn.addEventListener('click', () => {
    loadCurrentComponent();
  });

  el.nextQuestionBtn.addEventListener('click', () => {
    soundFX.playClick();
    advanceQuestion();
  });

  // Results Actions
  el.playAgainBtn.addEventListener('click', () => {
    soundFX.playClick();
    startQuiz(state.mode);
  });

  el.changeModeBtn.addEventListener('click', () => {
    soundFX.playClick();
    switchView('start');
  });

  el.resultsFullLbBtn.addEventListener('click', () => {
    soundFX.playClick();
    openLeaderboardModal(state.mode);
  });

  // Leaderboard Modal
  el.openLeaderboardBtn.addEventListener('click', () => {
    soundFX.playClick();
    openLeaderboardModal(state.currentView === 'start' ? 'all' : state.mode);
  });

  el.closeLbBtn.addEventListener('click', closeLeaderboardModal);
  el.lbDoneBtn.addEventListener('click', closeLeaderboardModal);
  el.lbModal.addEventListener('click', (e) => {
    if (e.target === el.lbModal) closeLeaderboardModal();
  });

  el.lbTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      soundFX.playClick();
      state.lbFilter = tab.dataset.filter;
      renderLeaderboardTable();
    });
  });

  el.clearLbBtn.addEventListener('click', () => {
    if (!state.clearArmed) {
      state.clearArmed = true;
      el.clearLbBtn.textContent = 'Click Again to Confirm';
      setTimeout(() => {
        state.clearArmed = false;
        el.clearLbBtn.textContent = 'Clear Leaderboard';
      }, 3000);
      return;
    }
    clearLeaderboard();
    state.clearArmed = false;
    el.clearLbBtn.textContent = 'Clear Leaderboard';
    renderLeaderboardTable();
  });

  // Keyboard shortcuts during Quiz
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el.lbModal.classList.contains('hidden')) {
      closeLeaderboardModal();
      return;
    }
    if (state.currentView !== 'quiz') return;

    if (e.key >= '1' && e.key <= '4' && !state.answered) {
      const idx = Number(e.key) - 1;
      const btns = el.optionsList.querySelectorAll('.option-btn');
      if (btns[idx] && !btns[idx].disabled) btns[idx].click();
    } else if ((e.key === 'Enter' || e.key === ' ') && state.answered) {
      e.preventDefault();
      advanceQuestion();
    } else if (e.key.toLowerCase() === 'r') {
      resetViewToDefault();
    }
  });
}

// ============================================================================
// Quiz Lifecycle
// ============================================================================

function startQuiz(mode) {
  stopTimer();
  const components = getComponentsByDifficulty(mode);
  if (!components.length) return;

  state.mode = mode;
  state.questions = shuffleArray(components);
  state.currentIndex = 0;
  state.score = 0;
  state.basePoints = 0;
  state.bonusPoints = 0;
  state.correctCount = 0;
  state.incorrectCount = 0;
  state.streak = 0;
  state.answered = false;
  state.history = [];
  state.lastEntryId = null;

  const meta = MODE_META[mode];
  el.hudModeBadge.textContent = meta.shortLabel;
  el.hudQTotal.textContent = String(state.questions.length);
  el.hudScore.textContent = '0';
  updateStreakDisplay();

  switchView('quiz');
  const v = ensureViewer();
  v.preload(state.questions.map((q) => q.modelPath));

  loadCurrentComponent();
}

function setActiveAngleBtn(angle) {
  el.angleBtns.forEach((b) => {
    b.classList.toggle('active', b.dataset.angle === angle);
  });
}

function resetViewToDefault() {
  const current = state.questions[state.currentIndex];
  const angle = current?.defaultAngle || 'iso';
  setActiveAngleBtn(angle);
  viewer?.setAngle(angle);
}

async function loadCurrentComponent() {
  stopTimer();
  state.answered = false;

  const q = state.questions[state.currentIndex];
  const total = state.questions.length;

  // Update Progress HUD
  el.hudQCurrent.textContent = String(state.currentIndex + 1);
  el.hudProgressFill.style.width = `${((state.currentIndex + 1) / total) * 100}%`;

  // Reset Timer Display while GLB loads
  resetTimerUI();

  // Hide Feedback, Render 4 Multiple-Choice Options (disabled until model loads)
  el.feedbackCard.classList.add('hidden');
  el.feedbackCard.classList.remove('is-correct', 'is-wrong');
  renderOptions(q, true);

  // Show Loader
  el.viewerError.classList.add('hidden');
  el.viewerLoader.classList.remove('hidden');
  el.viewerLoaderText.textContent = `Loading 3D Component (${state.currentIndex + 1}/${total})...`;

  try {
    const ok = await viewer.loadModel(q.modelPath, q.defaultAngle);
    if (!ok) return; // superseded by another load
    setActiveAngleBtn(q.defaultAngle);
    el.viewerLoader.classList.add('hidden');

    // Enable options and begin 15-second countdown
    enableOptions();
    startTimer();
  } catch (err) {
    console.error('Failed to load GLB model:', err);
    el.viewerLoader.classList.add('hidden');
    el.viewerError.classList.remove('hidden');
  }
}

function renderOptions(component, disabledInitially = false) {
  const choices = buildOptionsForComponent(component);
  el.optionsList.innerHTML = '';

  choices.forEach((choiceName, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.dataset.choice = choiceName;
    btn.disabled = disabledInitially;
    btn.innerHTML = `
      <span class="option-key">${idx + 1}</span>
      <span class="option-label">${choiceName}</span>
      <span class="option-icon" aria-hidden="true"></span>
    `;
    btn.addEventListener('click', () => handleAnswer(choiceName, btn));
    el.optionsList.appendChild(btn);
  });
}

function enableOptions() {
  el.optionsList.querySelectorAll('.option-btn').forEach((btn) => {
    btn.disabled = false;
  });
}

// ============================================================================
// 15-Second Countdown Timer
// ============================================================================

function resetTimerUI() {
  el.timerRingBox.classList.remove('warning', 'danger');
  el.hudTimerText.textContent = String(QUESTION_DURATION);
  el.timerProgressCircle.style.strokeDasharray = String(TIMER_CIRCUMFERENCE);
  el.timerProgressCircle.style.strokeDashoffset = '0';
}

function startTimer() {
  stopTimer();
  questionDeadline = performance.now() + QUESTION_DURATION * 1000;
  lastWholeSecond = QUESTION_DURATION;

  timerInterval = setInterval(() => {
    const remainingMs = Math.max(0, questionDeadline - performance.now());
    const remainingSec = remainingMs / 1000;
    const wholeSec = Math.ceil(remainingSec);

    el.hudTimerText.textContent = String(wholeSec);
    const ratio = 1 - remainingSec / QUESTION_DURATION;
    el.timerProgressCircle.style.strokeDashoffset = String(ratio * TIMER_CIRCUMFERENCE);

    el.timerRingBox.classList.toggle('warning', wholeSec <= 5 && wholeSec > 3);
    el.timerRingBox.classList.toggle('danger', wholeSec <= 3 && wholeSec > 0);

    if (wholeSec < lastWholeSecond && wholeSec <= 3 && wholeSec > 0) {
      soundFX.playTick();
    }
    lastWholeSecond = wholeSec;

    if (remainingMs <= 0) {
      stopTimer();
      handleTimeout();
    }
  }, 50);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

// ============================================================================
// Answer Evaluation & Feedback
// ============================================================================

function handleAnswer(selectedChoice, selectedBtn) {
  if (state.answered) return;
  state.answered = true;
  stopTimer();

  const remainingMs = Math.max(0, questionDeadline - performance.now());
  const remainingSec = remainingMs / 1000;
  const timeTaken = Math.min(QUESTION_DURATION, Math.max(0.1, QUESTION_DURATION - remainingSec));

  const q = state.questions[state.currentIndex];
  const isCorrect = selectedChoice === q.name;

  let earnedBase = 0;
  let earnedBonus = 0;

  if (isCorrect) {
    earnedBase = BASE_POINTS;
    earnedBonus = Math.ceil(remainingSec);
    state.basePoints += earnedBase;
    state.bonusPoints += earnedBonus;
    state.score += earnedBase + earnedBonus;
    state.correctCount += 1;
    state.streak += 1;
    soundFX.playCorrect();
    animateScoreDelta(earnedBase + earnedBonus);
  } else {
    state.incorrectCount += 1;
    state.streak = 0;
    soundFX.playWrong();
  }

  el.hudScore.textContent = String(state.score);
  updateStreakDisplay();

  // Highlight option buttons
  el.optionsList.querySelectorAll('.option-btn').forEach((btn) => {
    btn.disabled = true;
    const choice = btn.dataset.choice;
    const icon = btn.querySelector('.option-icon');
    if (choice === q.name) {
      btn.classList.add('correct');
      icon.textContent = '✓';
    } else if (btn === selectedBtn && !isCorrect) {
      btn.classList.add('wrong');
      icon.textContent = '✕';
    } else {
      btn.classList.add('dimmed');
    }
  });

  state.history.push({
    component: q,
    selected: selectedChoice,
    isCorrect,
    timedOut: false,
    timeTaken: timeTaken.toFixed(1),
    points: earnedBase + earnedBonus,
  });

  showFeedback({
    isCorrect,
    timedOut: false,
    component: q,
    earnedBase,
    earnedBonus,
  });
}

function handleTimeout() {
  if (state.answered) return;
  state.answered = true;

  const q = state.questions[state.currentIndex];
  state.incorrectCount += 1;
  state.streak = 0;
  updateStreakDisplay();
  soundFX.playWrong();

  el.optionsList.querySelectorAll('.option-btn').forEach((btn) => {
    btn.disabled = true;
    const choice = btn.dataset.choice;
    const icon = btn.querySelector('.option-icon');
    if (choice === q.name) {
      btn.classList.add('correct');
      icon.textContent = '✓';
    } else {
      btn.classList.add('dimmed');
    }
  });

  state.history.push({
    component: q,
    selected: 'No Answer',
    isCorrect: false,
    timedOut: true,
    timeTaken: QUESTION_DURATION.toFixed(1),
    points: 0,
  });

  showFeedback({
    isCorrect: false,
    timedOut: true,
    component: q,
    earnedBase: 0,
    earnedBonus: 0,
  });
}

function showFeedback({ isCorrect, timedOut, component, earnedBase, earnedBonus }) {
  el.feedbackCard.classList.remove('hidden', 'is-correct', 'is-wrong');
  el.feedbackCard.classList.add(isCorrect ? 'is-correct' : 'is-wrong');

  if (isCorrect) {
    el.feedbackStatusBadge.textContent = 'Correct Identification!';
    el.feedbackPointsPill.textContent = `+${earnedBase} base + ${earnedBonus} speed = +${earnedBase + earnedBonus} pts`;
  } else if (timedOut) {
    el.feedbackStatusBadge.textContent = "Time's Up!";
    el.feedbackPointsPill.textContent = '+0 pts';
  } else {
    el.feedbackStatusBadge.textContent = 'Incorrect';
    el.feedbackPointsPill.textContent = '+0 pts';
  }

  el.feedbackAnswerLine.textContent = `Component: ${component.fullName}`;
  el.feedbackExplanation.textContent = component.explanation;
  el.feedbackClue.textContent = component.clue;

  const isLast = state.currentIndex >= state.questions.length - 1;
  el.nextQuestionBtn.querySelector('span').textContent = isLast ? 'View Final Results' : 'Next Component';
}

function animateScoreDelta(pts) {
  el.hudScoreDelta.textContent = `+${pts}`;
  el.hudScoreDelta.classList.remove('hidden');
  void el.hudScoreDelta.offsetWidth; // trigger CSS animation reflow
  setTimeout(() => el.hudScoreDelta.classList.add('hidden'), 1050);
}

function updateStreakDisplay() {
  if (state.streak >= 2) {
    el.hudStreak.textContent = `🔥 ${state.streak}x Streak`;
    el.hudStreak.classList.remove('hidden');
  } else {
    el.hudStreak.classList.add('hidden');
  }
}

function advanceQuestion() {
  if (state.currentIndex < state.questions.length - 1) {
    state.currentIndex += 1;
    loadCurrentComponent();
  } else {
    finishQuiz();
  }
}

// ============================================================================
// Results & Performance Rating
// ============================================================================

function getPerformanceRating(accuracy, score) {
  if (accuracy === 100 && score >= 95) {
    return {
      rank: 'S-RANK',
      title: 'Silicon Architect',
      subtitle: 'Flawless accuracy and lightning-fast hardware recognition!',
    };
  }
  if (accuracy >= 80) {
    return {
      rank: 'A-RANK',
      title: 'Systems Engineer',
      subtitle: 'Sharp eye for PC architecture and component details.',
    };
  }
  if (accuracy >= 60) {
    return {
      rank: 'B-RANK',
      title: 'Hardware Specialist',
      subtitle: 'Solid foundation! Inspect a few more angles to push for S-Rank.',
    };
  }
  if (accuracy >= 40) {
    return {
      rank: 'C-RANK',
      title: 'PC Apprentice',
      subtitle: 'Good start—review the 3D clues and try another run!',
    };
  }
  return {
    rank: 'D-RANK',
    title: 'Circuit Explorer',
    subtitle: 'Every master builder starts here. Rotate, zoom, and try again!',
  };
}

function finishQuiz() {
  stopTimer();
  soundFX.playComplete();

  const total = state.questions.length;
  const accuracy = Math.round((state.correctCount / total) * 100);
  const rating = getPerformanceRating(accuracy, state.score);
  const playerName = el.playerNameInput.value.trim() || 'Player';

  const saved = addLeaderboardEntry({
    player: playerName,
    mode: state.mode,
    score: state.score,
    accuracy,
    correct: state.correctCount,
    total,
  });
  state.lastEntryId = saved.id;

  el.ratingBadge.textContent = rating.rank;
  el.resultsTitle.textContent = rating.title;
  el.resultsSubtitle.textContent = rating.subtitle;

  el.resTotalScore.textContent = String(state.score);
  el.resScoreBreakdown.textContent = `${state.basePoints} base + ${state.bonusPoints} speed bonus`;
  el.resAccuracy.textContent = `${accuracy}%`;
  el.resModeLabel.textContent = MODE_META[state.mode].label;
  el.resCorrect.textContent = String(state.correctCount);
  el.resIncorrect.textContent = String(state.incorrectCount);

  renderResultsBreakdown();
  renderMiniLeaderboard();
  switchView('results');
}

function renderResultsBreakdown() {
  el.resultsBreakdownList.innerHTML = '';
  state.history.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'breakdown-item';
    const statusText = item.isCorrect
      ? `Identified in ${item.timeTaken}s`
      : item.timedOut
      ? 'Timed out'
      : `Answered "${item.selected}"`;

    li.innerHTML = `
      <div class="breakdown-left">
        <span class="breakdown-dot ${item.isCorrect ? 'ok' : 'bad'}"></span>
        <div>
          <div class="breakdown-name">${item.component.name}</div>
          <div class="breakdown-meta">${statusText}</div>
        </div>
      </div>
      <span class="breakdown-pts">${item.isCorrect ? `+${item.points} pts` : '0 pts'}</span>
    `;
    el.resultsBreakdownList.appendChild(li);
  });
}

function renderMiniLeaderboard() {
  const top = getLeaderboard(state.mode).slice(0, 5);
  el.resultsLeaderboardMini.innerHTML = '';
  if (!top.length) {
    el.resultsLeaderboardMini.innerHTML = '<div class="lb-empty">No scores recorded yet.</div>';
    return;
  }

  top.forEach((entry, idx) => {
    const row = document.createElement('div');
    row.className = `mini-lb-row${entry.id === state.lastEntryId ? ' highlight' : ''}`;
    row.innerHTML = `
      <div class="mini-lb-left">
        <span class="rank-num">#${idx + 1}</span>
        <span>${escapeHtml(entry.player)}</span>
      </div>
      <span class="breakdown-pts">${entry.score} pts (${entry.accuracy}%)</span>
    `;
    el.resultsLeaderboardMini.appendChild(row);
  });
}

// ============================================================================
// Leaderboard Modal
// ============================================================================

function openLeaderboardModal(defaultFilter = 'all') {
  state.lbFilter = defaultFilter;
  renderLeaderboardTable();
  el.lbModal.classList.remove('hidden');
}

function closeLeaderboardModal() {
  el.lbModal.classList.add('hidden');
}

function renderLeaderboardTable() {
  el.lbTabs.forEach((t) => {
    t.classList.toggle('active', t.dataset.filter === state.lbFilter);
  });

  const entries = getLeaderboard(state.lbFilter);
  el.lbTableBody.innerHTML = '';
  el.lbEmptyState.classList.toggle('hidden', entries.length > 0);

  entries.forEach((entry, idx) => {
    const tr = document.createElement('tr');
    const modeLabel = MODE_META[entry.mode]?.shortLabel || entry.mode.toUpperCase();
    tr.innerHTML = `
      <td><strong>#${idx + 1}</strong></td>
      <td>${escapeHtml(entry.player)}</td>
      <td><span class="hud-mode-badge">${modeLabel}</span></td>
      <td><strong>${entry.score}</strong></td>
      <td>${entry.accuracy}% (${entry.correct}/${entry.total})</td>
      <td>${formatEntryDate(entry.timestamp)}</td>
    `;
    el.lbTableBody.appendChild(tr);
  });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

init();
