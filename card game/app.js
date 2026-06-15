/* ==========================================================================
   PUFF N' PROCESS® – COUPLES EDITION
   Interactive Application Script
   ========================================================================== */

// Global State
let deck = [];
let activePlayPool = [];
let drawnCards = [];
let currentCard = null;
let currentTurn = 0; // 0 for Player 1, 1 for Player 2
let soundEnabled = true;

const playerStats = {
  p1: { name: "Partner A", answers: 0, skips: 0 },
  p2: { name: "Partner B", answers: 0, skips: 0 }
};

// Web Audio API Sound Synthesizer
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playSound(type) {
  if (!soundEnabled) return;
  initAudio();
  if (!audioCtx) return;

  // Resume context if suspended (browser security autoplays)
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const now = audioCtx.currentTime;

  switch (type) {
    case 'slide': // Friction sound of drawing card
      {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const filter = audioCtx.createBiquadFilter();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.3);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, now);
        filter.frequency.exponentialRampToValueAtTime(100, now + 0.3);

        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + 0.3);
      }
      break;

    case 'flip': // Card snap/flip sound
      {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.15);

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + 0.15);
      }
      break;

    case 'connect': // Healing / Intimacy chime sound
      {
        const frequencies = [261.63, 329.63, 392.00, 523.25]; // C major chord
        frequencies.forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.05);

          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(0.1, now + idx * 0.05 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.6);

          osc.connect(gain);
          gain.connect(audioCtx.destination);

          osc.start(now + idx * 0.05);
          osc.stop(now + idx * 0.05 + 0.6);
        });
      }
      break;

    case 'smoke': // Low friction exhalation white noise for skip
      {
        const bufferSize = audioCtx.sampleRate * 0.8; // 0.8 seconds
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(300, now);
        filter.frequency.exponentialRampToValueAtTime(150, now + 0.8);

        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.25, now + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);

        noise.start(now);
        noise.stop(now + 0.8);
      }
      break;
  }
}


// ==========================================================================
// AMBIENT SMOKE CANVAS ENGINE
// ==========================================================================
function initSmokeCanvas() {
  const canvas = document.getElementById('smoke-canvas');
  const ctx = canvas.getContext('2d');
  
  let particles = [];
  const particleCount = 28;

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  class Particle {
    constructor() {
      this.reset();
      this.y = Math.random() * canvas.height; // Spread initially
    }

    reset() {
      this.x = Math.random() * canvas.width;
      this.y = canvas.height + Math.random() * 100;
      this.size = Math.random() * 120 + 60;
      this.speedY = Math.random() * 0.6 + 0.2;
      this.speedX = Math.random() * 0.4 - 0.2;
      this.alpha = Math.random() * 0.05 + 0.01;
      this.colorType = Math.random(); // 0: green, 1: purple, 2: gold/neutral
    }

    update() {
      this.y -= this.speedY;
      this.x += this.speedX;
      
      // Expand slightly as it floats up
      this.size += 0.05;

      // Wrap-around horizontally
      if (this.x < -this.size || this.x > canvas.width + this.size) {
        this.speedX = -this.speedX;
      }

      // Reset when floating off top
      if (this.y < -this.size) {
        this.reset();
      }
    }

    draw() {
      ctx.beginPath();
      let grad = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.size);
      
      if (this.colorType < 0.35) {
        // Emerald Green smoke accent
        grad.addColorStop(0, `rgba(15, 164, 124, ${this.alpha})`);
      } else if (this.colorType < 0.7) {
        // Purple smoke accent
        grad.addColorStop(0, `rgba(144, 66, 219, ${this.alpha})`);
      } else {
        // Neutral golden gray smoke
        grad.addColorStop(0, `rgba(212, 175, 55, ${this.alpha * 0.6})`);
      }
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = grad;
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Populate particles
  for (let i = 0; i < particleCount; i++) {
    particles.push(new Particle());
  }

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.update();
      p.draw();
    });
    requestAnimationFrame(animate);
  }

  animate();
}


// ==========================================================================
// CORE APPLICATION CODE
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
  initSmokeCanvas();

  // Load Deck Database
  fetch('cards.json')
    .then(res => res.json())
    .then(data => {
      deck = data;
      buildExplorerGrid();
      buildPrintSheets();
      resetGame();
    })
    .catch(err => {
      console.error("Error loading card library JSON data:", err);
    });

  // Event Binding for Navigation/Tabs
  const navBtns = document.querySelectorAll(".nav-btn");
  const tabContents = document.querySelectorAll(".tab-content");

  navBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const targetTab = btn.getAttribute("data-tab");
      
      // Update Navbar classes
      navBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");

      // Update Section views
      tabContents.forEach(tab => {
        tab.classList.remove("active-tab");
        if (tab.id === targetTab) {
          tab.classList.add("active-tab");
        }
      });

      playSound('slide');
    });
  });

  // Sound Controller
  const soundBtn = document.getElementById("sound-toggle");
  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundBtn.querySelector(".sound-icon").textContent = soundEnabled ? "🔊" : "🔇";
    soundBtn.classList.toggle("muted", !soundEnabled);
  });

  // Setup Player Name Live Sync
  const p1Input = document.getElementById("player1-name");
  const p2Input = document.getElementById("player2-name");
  
  p1Input.addEventListener("input", () => {
    playerStats.p1.name = p1Input.value || "Partner A";
    updateScoresUI();
  });
  p2Input.addEventListener("input", () => {
    playerStats.p2.name = p2Input.value || "Partner B";
    updateScoresUI();
  });

  // Interactive 3D Card Play Mode
  const drawCardBtn = document.getElementById("draw-card-btn");
  const resetGameBtn = document.getElementById("reset-game-btn");
  const activeCardEl = document.getElementById("active-game-card");
  
  const answerBtn = document.getElementById("btn-answer");
  const skipBtn = document.getElementById("btn-skip");
  const interactionsEl = document.getElementById("card-interaction-controls");

  // Flip active play card on click
  activeCardEl.addEventListener("click", () => {
    activeCardEl.classList.toggle("flipped");
    playSound('flip');
  });

  // Draw card trigger
  drawCardBtn.addEventListener("click", () => {
    drawNextCard();
  });

  resetGameBtn.addEventListener("click", () => {
    if (confirm("Reset current game session? This clears scores and reshuffles drawn cards.")) {
      resetGame();
    }
  });

  // Answered question
  answerBtn.addEventListener("click", (e) => {
    e.stopPropagation(); // Stop card flipping from button click
    const activePlayerKey = currentTurn === 0 ? 'p1' : 'p2';
    playerStats[activePlayerKey].answers++;
    playSound('connect');
    endTurn();
  });

  // Skipped question
  skipBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const activePlayerKey = currentTurn === 0 ? 'p1' : 'p2';
    playerStats[activePlayerKey].skips++;
    playSound('smoke');
    endTurn();
  });

  // Explorer Tab Filters
  const filterChips = document.querySelectorAll(".filter-chip");
  filterChips.forEach(chip => {
    chip.addEventListener("click", () => {
      filterChips.forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      buildExplorerGrid(chip.getAttribute("data-filter"), document.getElementById("explorer-search-input").value);
    });
  });

  // Explorer Search Input
  const searchInput = document.getElementById("explorer-search-input");
  searchInput.addEventListener("input", () => {
    const activeFilter = document.querySelector(".filter-chip.active").getAttribute("data-filter");
    buildExplorerGrid(activeFilter, searchInput.value);
  });

  // Flip All Explorer Cards
  let explorerAllFlipped = false;
  document.getElementById("btn-flip-all-explorer").addEventListener("click", () => {
    explorerAllFlipped = !explorerAllFlipped;
    const explorerCards = document.querySelectorAll(".explorer-card");
    explorerCards.forEach(card => {
      if (explorerAllFlipped) {
        card.classList.add("flipped");
      } else {
        card.classList.remove("flipped");
      }
    });
    playSound('flip');
  });

  // Mockup Slider dot controls
  const slideDots = document.querySelectorAll(".slider-dot");
  const slides = document.querySelectorAll(".mockup-slide");

  slideDots.forEach(dot => {
    dot.addEventListener("click", () => {
      slideDots.forEach(d => d.classList.remove("active"));
      slides.forEach(s => s.classList.remove("active"));

      dot.classList.add("active");
      document.getElementById(dot.getAttribute("data-slide")).classList.add("active");
      playSound('slide');
    });
  });

  // Print Studio Controls
  const printCropChk = document.getElementById("print-crop-marks");
  const printBleedChk = document.getElementById("print-bleed-area");
  const printFilterSelect = document.getElementById("print-deck-select");
  const triggerPrintBtn = document.getElementById("btn-trigger-print");

  const updatePrintPreview = () => {
    buildPrintSheets(
      printFilterSelect.value,
      printCropChk.checked,
      printBleedChk.checked
    );
  };

  printCropChk.addEventListener("change", updatePrintPreview);
  printBleedChk.addEventListener("change", updatePrintPreview);
  printFilterSelect.addEventListener("change", updatePrintPreview);

  triggerPrintBtn.addEventListener("click", () => {
    window.print();
  });

  // Live update deck stats when play categories change
  const catBluntChk = document.getElementById("cat-blunt-chk");
  const catProcessChk = document.getElementById("cat-process-chk");
  catBluntChk.addEventListener("change", () => {
    updatePlayPool();
  });
  catProcessChk.addEventListener("change", () => {
    updatePlayPool();
  });

  // Footer navigation shortcuts
  document.getElementById("footer-to-game").addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("nav-game").click();
  });
  document.getElementById("footer-to-print").addEventListener("click", (e) => {
    e.preventDefault();
    document.getElementById("nav-print").click();
  });
});


// ==========================================================================
// GAMEPLAY LOGIC FUNCTIONS
// ==========================================================================
function resetGame() {
  playerStats.p1.answers = 0;
  playerStats.p1.skips = 0;
  playerStats.p2.answers = 0;
  playerStats.p2.skips = 0;
  
  drawnCards = [];
  currentTurn = 0;

  // Filter play pool according to user selections (remove Instruction card)
  updatePlayPool();
  updateScoresUI();
  
  // Set active card back to normal state
  const activeCardEl = document.getElementById("active-game-card");
  activeCardEl.className = "card-3d";
  activeCardEl.classList.remove("flipped");
  
  document.getElementById("game-card-category").textContent = "GET STARTED";
  document.getElementById("game-card-number").textContent = "";
  document.getElementById("game-card-text").textContent = "Choose your categories, select who starts, and click 'Draw Next Card' to begin.";
  document.getElementById("game-card-icon").textContent = "🌿💜";
  
  document.getElementById("card-interaction-controls").classList.add("hidden");
  
  // Set initial player names
  playerStats.p1.name = document.getElementById("player1-name").value || "Partner A";
  playerStats.p2.name = document.getElementById("player2-name").value || "Partner B";
  document.getElementById("current-player-name").textContent = playerStats.p1.name;
}

function updatePlayPool() {
  const allowBlunt = document.getElementById("cat-blunt-chk").checked;
  const allowProcess = document.getElementById("cat-process-chk").checked;
  
  activePlayPool = deck.filter(card => {
    if (card.category === "instruction") return false;
    if (card.category === "blunt" && allowBlunt) return true;
    if (card.category === "process" && allowProcess) return true;
    return false;
  });

  // Update deck size count text
  const totalPlayableCount = activePlayPool.length;
  const remaining = totalPlayableCount - drawnCards.filter(c => activePlayPool.some(ap => ap.id === c.id)).length;
  document.getElementById("cards-remaining-count").textContent = remaining;
}

function updateScoresUI() {
  document.getElementById("score-lbl-a").textContent = playerStats.p1.name;
  document.getElementById("score-lbl-b").textContent = playerStats.p2.name;
  
  document.getElementById("p1-answers").textContent = playerStats.p1.answers;
  document.getElementById("p1-skips").textContent = playerStats.p1.skips;
  
  document.getElementById("p2-answers").textContent = playerStats.p2.answers;
  document.getElementById("p2-skips").textContent = playerStats.p2.skips;
  
  const activePlayerName = currentTurn === 0 ? playerStats.p1.name : playerStats.p2.name;
  document.getElementById("current-player-name").textContent = activePlayerName;
}

function drawNextCard() {
  updatePlayPool(); // refresh in case boxes checked during game
  
  // Exclude drawn cards
  const remainingPool = activePlayPool.filter(card => !drawnCards.some(dc => dc.id === card.id));
  
  if (remainingPool.length === 0) {
    alert("Connection Built! You have completed all cards in the selected categories. Reset to play again!");
    return;
  }
  
  // Pick random
  const randomIndex = Math.floor(Math.random() * remainingPool.length);
  currentCard = remainingPool[randomIndex];
  drawnCards.push(currentCard);

  // Play draw sound
  playSound('slide');

  // Trigger flip back to rear side first, then load data and flip forward
  const activeCardEl = document.getElementById("active-game-card");
  
  // Flip card back to rear first if it was already showing front
  if (activeCardEl.classList.contains("flipped")) {
    activeCardEl.classList.remove("flipped");
    setTimeout(loadCardContentAndShow, 300);
  } else {
    loadCardContentAndShow();
  }
}

function loadCardContentAndShow() {
  const activeCardEl = document.getElementById("active-game-card");
  
  // Clear category themes
  activeCardEl.classList.remove("blunt", "process");
  
  // Set theme class
  activeCardEl.classList.add(currentCard.category);

  // Load Content
  document.getElementById("game-card-category").textContent = currentCard.category === 'blunt' ? "LET'S BE BLUNT" : "PUFF N' PROCESS";
  document.getElementById("game-card-number").textContent = `#${currentCard.number}`;
  document.getElementById("game-card-text").textContent = currentCard.text;
  document.getElementById("game-card-icon").textContent = currentCard.emoji;

  // Reveal front in 3D flip animation
  setTimeout(() => {
    activeCardEl.classList.add("flipped");
    playSound('flip');
    
    // Show answer/skip options
    document.getElementById("card-interaction-controls").classList.remove("hidden");
  }, 100);

  // Update deck size count text
  updatePlayPool();
}

function endTurn() {
  // Hide controls until next draw
  document.getElementById("card-interaction-controls").classList.add("hidden");
  
  // Switch turns
  currentTurn = currentTurn === 0 ? 1 : 0;
  updateScoresUI();
}


// ==========================================================================
// DECK EXPLORER GRID BUILDER
// ==========================================================================
function buildExplorerGrid(categoryFilter = "all", searchQuery = "") {
  const grid = document.getElementById("explorer-cards-grid");
  grid.innerHTML = ""; // clear old
  
  const queryClean = searchQuery.toLowerCase().trim();

  const filtered = deck.filter(card => {
    // 1. Category check
    if (categoryFilter !== "all" && card.category !== categoryFilter) {
      return false;
    }
    // 2. Search query check
    if (queryClean !== "") {
      const matchText = card.text ? card.text.toLowerCase().includes(queryClean) : false;
      const matchCat = card.category.toLowerCase().includes(queryClean);
      const matchNum = card.number ? String(card.number).includes(queryClean) : false;
      if (!matchText && !matchCat && !matchNum) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="no-results glass" style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-secondary);">No cards match your search criteria.</div>`;
    return;
  }

  filtered.forEach(card => {
    const cardScene = document.createElement("div");
    cardScene.className = "explorer-card-scene";
    
    const card3d = document.createElement("div");
    card3d.className = `explorer-card ${card.category}`;
    
    // Front Face HTML
    let frontHTML = "";
    if (card.category === "instruction") {
      frontHTML = `
        <div class="explorer-card-face explorer-card-front">
          <div class="card-header">
            <span class="card-icon">${card.emoji}</span>
            <span class="card-category-name">RULES</span>
            <span class="card-number">INFO</span>
          </div>
          <div class="card-body" style="flex-direction: column; justify-content: flex-start; align-items: stretch; margin: 8px 0;">
            <h4 class="instruction-title">${card.title}</h4>
            <span class="instruction-subtitle">${card.subtitle}</span>
            <ul class="instruction-list">
              ${card.rules.map(rule => `<li>${rule}</li>`).join("")}
            </ul>
            <div class="instruction-house"><strong>House Rule:</strong> ${card.houseRule}</div>
            <div class="instruction-closing">
              ${card.closing.skip}<br><strong>${card.closing.answer}</strong>
            </div>
          </div>
        </div>
      `;
    } else {
      frontHTML = `
        <div class="explorer-card-face explorer-card-front">
          <div class="card-header">
            <span class="card-icon">${card.emoji}</span>
            <span class="card-category-name">${card.category === 'blunt' ? "LET'S BE BLUNT" : "PUFF N' PROCESS"}</span>
            <span class="card-number">#${card.number}</span>
          </div>
          <div class="card-body">
            <p class="card-question-text">${card.text}</p>
          </div>
          <div class="card-artwork-bg"></div>
          <div class="card-footer">
            <span class="card-brand">PUFF N' PROCESS®</span>
          </div>
        </div>
      `;
    }

    // Back Face HTML
    const backHTML = `
      <div class="explorer-card-face explorer-card-back">
        <div class="logo-circle">
          <img src="assets/smoke_couple.png" alt="Couple outlines" style="width: 85%; height: 85%; object-fit: contain;">
        </div>
        <h2 class="card-back-title" style="font-size: 1rem;">PUFF N' PROCESS®</h2>
        <span class="card-back-sub" style="font-size: 0.55rem; letter-spacing: 2px;">COUPLES EDITION</span>
        <div class="divider-gold" style="margin: 8px auto; width: 30px;"></div>
        <p class="card-back-tagline" style="font-size: 0.5rem; letter-spacing: 2px;">ELEVATE • REFLECT • CONNECT</p>
      </div>
    `;

    card3d.innerHTML = frontHTML + backHTML;

    // Flip card individual click event
    card3d.addEventListener("click", () => {
      card3d.classList.toggle("flipped");
      playSound('flip');
    });

    cardScene.appendChild(card3d);
    grid.appendChild(cardScene);
  });
}


// ==========================================================================
// PRINT STUDIO DYNAMIC SHEETS GENERATOR
// ==========================================================================
function buildPrintSheets(filter = "all", showCropMarks = true, includeBleed = true) {
  const container = document.getElementById("print-sheets-container");
  container.innerHTML = ""; // Clear old sheets

  // Filter print cards
  let printDeck = deck.filter(card => {
    if (filter === "all") return true;
    if (filter === "blunt" && card.category === "blunt") return true;
    if (filter === "process" && card.category === "process") return true;
    if (filter === "instruction" && card.category === "instruction") return true;
    return false;
  });

  if (printDeck.length === 0) {
    container.innerHTML = `<p style="color: var(--text-secondary);">No cards selected to print.</p>`;
    return;
  }

  // Cards per sheet is 9 (3x3 grid)
  const cardsPerPage = 9;
  const pageCount = Math.ceil(printDeck.length / cardsPerPage);

  for (let pageIdx = 0; pageIdx < pageCount; pageIdx++) {
    // 1. GENERATE FRONTS PAGE
    const frontsSheet = document.createElement("div");
    frontsSheet.className = `print-page-sheet ${includeBleed ? 'with-bleed' : ''}`;
    frontsSheet.setAttribute("data-page-type", `Fronts - Page ${pageIdx + 1}`);

    // Slice 9 cards for this page
    const startIdx = pageIdx * cardsPerPage;
    const pageCards = printDeck.slice(startIdx, startIdx + cardsPerPage);

    // Render Fronts
    pageCards.forEach((card) => {
      frontsSheet.appendChild(createPrintCardElement(card, 'front', includeBleed, showCropMarks));
    });

    // Pad fronts sheet if final page has fewer than 9 cards
    if (pageCards.length < cardsPerPage) {
      for (let pad = pageCards.length; pad < cardsPerPage; pad++) {
        const spacer = document.createElement("div");
        spacer.className = "printable-card-wrapper spacer";
        frontsSheet.appendChild(spacer);
      }
    }

    container.appendChild(frontsSheet);

    // 2. GENERATE BACKS PAGE (With horizontal column reversal to align for duplex printing!)
    const backsSheet = document.createElement("div");
    backsSheet.className = `print-page-sheet ${includeBleed ? 'with-bleed' : ''}`;
    backsSheet.setAttribute("data-page-type", `Backs (Duplex Aligned) - Page ${pageIdx + 1}`);

    // Establish horizontal reverse indices for 3x3 layout
    // Original layout index matching fronts:
    // [0, 1, 2]
    // [3, 4, 5]
    // [6, 7, 8]
    //
    // For backs (flip horizontally to line up back-to-back):
    // [2, 1, 0]
    // [5, 4, 3]
    // [8, 7, 6]
    const reverseOrder = [2, 1, 0, 5, 4, 3, 8, 7, 6];
    
    // Fill the backs sheet following reverse order mapping
    for (let gridIdx = 0; gridIdx < cardsPerPage; gridIdx++) {
      const targetCardIndex = reverseOrder[gridIdx];
      
      if (targetCardIndex < pageCards.length) {
        const card = pageCards[targetCardIndex];
        backsSheet.appendChild(createPrintCardElement(card, 'back', includeBleed, showCropMarks));
      } else {
        // Spacer for padded cards
        const spacer = document.createElement("div");
        spacer.className = "printable-card-wrapper spacer";
        backsSheet.appendChild(spacer);
      }
    }

    container.appendChild(backsSheet);
  }
}

function createPrintCardElement(card, face = 'front', includeBleed = true, showCropMarks = true) {
  const wrapper = document.createElement("div");
  wrapper.className = "printable-card-wrapper";

  const cardEl = document.createElement("div");
  cardEl.className = `print-card ${includeBleed ? 'bleed-card' : ''}`;

  if (face === 'front') {
    cardEl.classList.add(`${card.category}-print`);

    if (card.category === 'instruction') {
      cardEl.innerHTML = `
        <div class="card-header">
          <span class="card-icon">${card.emoji}</span>
          <span class="card-category-name">RULES</span>
          <span class="card-number">INFO</span>
        </div>
        <div class="card-body" style="flex-direction: column; justify-content: flex-start; align-items: stretch; margin: 4px 0;">
          <h4 class="instruction-title" style="font-size: 0.8rem !important;">${card.title}</h4>
          <span class="instruction-subtitle" style="font-size: 0.5rem !important;">${card.subtitle}</span>
          <ul class="instruction-list" style="font-size: 0.55rem !important; line-height: 1.25 !important; padding-left: 8px !important; margin-bottom: 4px !important;">
            ${card.rules.map(rule => `<li>${rule}</li>`).join("")}
          </ul>
          <div class="instruction-house" style="font-size: 0.55rem !important; padding: 2px !important; margin-bottom: 4px !important;"><strong>House:</strong> ${card.houseRule}</div>
          <div class="instruction-closing" style="font-size: 0.55rem !important; padding-top: 4px !important;">
            ${card.closing.skip}<br><strong>${card.closing.answer}</strong>
          </div>
        </div>
      `;
    } else {
      cardEl.innerHTML = `
        <div class="card-header">
          <span class="card-icon">${card.emoji}</span>
          <span class="card-category-name">${card.category === 'blunt' ? "LET'S BE BLUNT" : "PUFF N' PROCESS"}</span>
          <span class="card-number">#${card.number}</span>
        </div>
        <div class="card-body">
          <p class="card-question-text">${card.text}</p>
        </div>
        <div class="card-footer">
          <span class="card-brand">PUFF N' PROCESS®</span>
        </div>
      `;
    }
  } else {
    // Card back design printing
    cardEl.classList.add("print-card-back");
    cardEl.innerHTML = `
      <div class="logo-circle">
        <img src="assets/smoke_couple.png" alt="Logo couple" style="width: 85%; height: 85%; object-fit: contain;">
      </div>
      <h2>PUFF N' PROCESS®</h2>
      <span>COUPLES EDITION</span>
      <div class="divider-gold"></div>
      <p>ELEVATE • REFLECT • CONNECT</p>
    `;
  }

  wrapper.appendChild(cardEl);

  // Render crop markings around card boundary if checked
  if (showCropMarks) {
    const tl = document.createElement("div"); tl.className = "crop-mark crop-tl";
    const tr = document.createElement("div"); tr.className = "crop-mark crop-tr";
    const bl = document.createElement("div"); bl.className = "crop-mark crop-bl";
    const br = document.createElement("div"); br.className = "crop-mark crop-br";
    
    wrapper.appendChild(tl);
    wrapper.appendChild(tr);
    wrapper.appendChild(bl);
    wrapper.appendChild(br);
  }

  return wrapper;
}
