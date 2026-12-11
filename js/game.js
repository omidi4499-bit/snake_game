(function (global) {
  const { GRID_SIZE, FRUITS, GOLDEN_FRUIT, PACES, LEVELS } = global.SnakeLevels;
  const Audio = global.SnakeAudio;
  const Renderer = global.SnakeRenderer;

  const STORAGE_KEY = "verdant_serpent_save_v1";
  const COMBO_WINDOW_MS = 4500;
  const MAX_COMBO = 4;
  const formatArabicNumber = (value) => new Intl.NumberFormat("ar").format(value);

  function createEmptyPaceProgress() {
    return Object.keys(PACES).reduce((progress, paceKey) => {
      progress[paceKey] = [];
      return progress;
    }, {});
  }

  function normalizePaceProgress(progress) {
    const normalized = createEmptyPaceProgress();
    Object.keys(PACES).forEach((paceKey) => {
      const cleared = progress && Array.isArray(progress[paceKey]) ? progress[paceKey] : [];
      normalized[paceKey] = Array.from(new Set(cleared.filter((levelId) =>
        LEVELS.some((level) => level.id === levelId)
      )));
    });
    return normalized;
  }

  const DIR_VECTORS = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 },
  };

  const OPPOSITE_DIR = {
    UP: "DOWN",
    DOWN: "UP",
    LEFT: "RIGHT",
    RIGHT: "LEFT",
  };

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return {
          highScore: 0,
          clearedLevels: [],
          clearedLevelsByPace: createEmptyPaceProgress(),
          levelBest: {},
          muted: false,
        };
      }
      const parsed = JSON.parse(raw);
      return {
        highScore: Number(parsed.highScore) || 0,
        clearedLevels: Array.isArray(parsed.clearedLevels) ? parsed.clearedLevels : [],
        clearedLevelsByPace: normalizePaceProgress(parsed.clearedLevelsByPace),
        levelBest: parsed.levelBest && typeof parsed.levelBest === "object" ? parsed.levelBest : {},
        muted: Boolean(parsed.muted),
      };
    } catch {
      return {
        highScore: 0,
        clearedLevels: [],
        clearedLevelsByPace: createEmptyPaceProgress(),
        levelBest: {},
        muted: false,
      };
    }
  }

  function persistSave(save) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota / privacy-mode errors
    }
  }

  class SnakeGame {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.renderer = new Renderer(this.canvas, GRID_SIZE);
      this.save = loadSave();
      Audio.setMuted(this.save.muted);

      this.selectedLevelIndex = 0;
      this.paceKey = "classic";
      this.endlessMode = false;

      this.state = {
        status: "menu", // menu | playing | paused | complete | gameover
        level: LEVELS[0],
        snake: [],
        prevSnake: [],
        dir: "RIGHT",
        dirQueue: [],
        pendingGrowth: 0,
        fruit: null,
        goldenFruit: null,
        score: 0,
        levelScore: 0,
        fruitsEatenInLevel: 0,
        combo: 0,
        comboExpiresAt: 0,
        maxLength: 3,
      };

      this.lastFrameTime = performance.now();
      this.tickAccumulator = 0;

      this.bindElements();
      this.bindEvents();
      this.updateTouchControls();
      this.showStartPage("intro");
      this.renderStartMenu();
      this.updateSoundButton();
      this.updateHUD(false);

      requestAnimationFrame((t) => this.loop(t));
    }

    bindElements() {
      this.els = {
        hudLevelLabel: document.getElementById("hudLevelLabel"),
        hudScore: document.getElementById("hudScore"),
        hudBest: document.getElementById("hudBest"),
        hudLength: document.getElementById("hudLength"),
        hudFruits: document.getElementById("hudFruits"),
        hudProgressTrack: document.getElementById("hudProgressTrack"),
        hudProgressFill: document.getElementById("hudProgressFill"),

        comboBadge: document.getElementById("comboBadge"),
        comboText: document.getElementById("comboText"),
        comboBarFill: document.getElementById("comboBarFill"),
        wrapBadge: document.getElementById("wrapBadge"),

        btnSound: document.getElementById("btnSound"),
        soundIcon: document.getElementById("soundIcon"),
        btnPause: document.getElementById("btnPause"),
        btnTouchPause: document.getElementById("btnTouchPause"),
        touchPauseIcon: document.getElementById("touchPauseIcon"),
        btnMenu: document.getElementById("btnMenu"),

        startOverlay: document.getElementById("startOverlay"),
        introPage: document.getElementById("introPage"),
        levelsPage: document.getElementById("levelsPage"),
        btnShowLevels: document.getElementById("btnShowLevels"),
        btnBackToIntro: document.getElementById("btnBackToIntro"),
        startTotalBest: document.getElementById("startTotalBest"),
        startClearedCount: document.getElementById("startClearedCount"),
        paceSelector: document.getElementById("paceSelector"),
        levelsGrid: document.getElementById("levelsGrid"),
        selectedLevelSummary: document.getElementById("selectedLevelSummary"),
        btnStartGame: document.getElementById("btnStartGame"),

        pauseOverlay: document.getElementById("pauseOverlay"),
        pauseSub: document.getElementById("pauseSub"),
        btnResume: document.getElementById("btnResume"),
        btnRestartFromPause: document.getElementById("btnRestartFromPause"),
        btnMenuFromPause: document.getElementById("btnMenuFromPause"),

        levelCompleteOverlay: document.getElementById("levelCompleteOverlay"),
        completeTitle: document.getElementById("completeTitle"),
        completeSub: document.getElementById("completeSub"),
        completeScore: document.getElementById("completeScore"),
        completeLength: document.getElementById("completeLength"),
        completeBonus: document.getElementById("completeBonus"),
        btnNextLevel: document.getElementById("btnNextLevel"),
        btnReplayLevel: document.getElementById("btnReplayLevel"),
        btnMenuFromComplete: document.getElementById("btnMenuFromComplete"),

        gameOverOverlay: document.getElementById("gameOverOverlay"),
        gameOverIcon: document.getElementById("gameOverIcon"),
        gameOverTitle: document.getElementById("gameOverTitle"),
        gameOverReason: document.getElementById("gameOverReason"),
        newRecordBanner: document.getElementById("newRecordBanner"),
        finalScore: document.getElementById("finalScore"),
        finalBest: document.getElementById("finalBest"),
        finalLength: document.getElementById("finalLength"),
        btnRetry: document.getElementById("btnRetry"),
        btnEndless: document.getElementById("btnEndless"),
        btnMenuFromOver: document.getElementById("btnMenuFromOver"),
      };
    }

    bindEvents() {
      this.els.btnShowLevels.addEventListener("click", () => {
        Audio.click();
        this.showStartPage("levels");
      });
      this.els.btnBackToIntro.addEventListener("click", () => {
        Audio.click();
        this.showStartPage("intro");
      });

      // Pace buttons
      this.els.paceSelector.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-pace]");
        if (!btn) return;
        const selectedPace = btn.dataset.pace;
        if (!Object.prototype.hasOwnProperty.call(PACES, selectedPace)) return;
        this.paceKey = selectedPace;
        Audio.click();
        this.els.paceSelector.querySelectorAll(".seg-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        this.selectedLevelIndex = Math.min(this.selectedLevelIndex, this.getHighestUnlockedLevelIndex());
        this.renderStartMenu();
      });

      this.els.btnStartGame.addEventListener("click", () => {
        if (!this.isLevelUnlocked(this.selectedLevelIndex)) return;
        Audio.click();
        this.startNewRun(this.selectedLevelIndex, false);
      });

      this.els.btnSound.addEventListener("click", () => this.toggleSound());
      this.els.btnPause.addEventListener("click", () => this.togglePause());
      this.els.btnTouchPause.addEventListener("click", () => this.togglePause());
      this.els.btnMenu.addEventListener("click", () => {
        Audio.click();
        this.showMenu();
      });

      this.els.btnResume.addEventListener("click", () => {
        Audio.click();
        this.togglePause();
      });
      this.els.btnRestartFromPause.addEventListener("click", () => {
        Audio.click();
        this.startLevel(this.selectedLevelIndex, this.state.score, this.endlessMode);
      });
      this.els.btnMenuFromPause.addEventListener("click", () => {
        Audio.click();
        this.showMenu();
      });

      this.els.btnNextLevel.addEventListener("click", () => {
        Audio.click();
        if (this.isLevelUnlocked(this.selectedLevelIndex + 1)) {
          this.selectedLevelIndex += 1;
          this.startLevel(this.selectedLevelIndex, this.state.score, false);
        }
      });
      this.els.btnReplayLevel.addEventListener("click", () => {
        Audio.click();
        this.startLevel(this.selectedLevelIndex, 0, false);
      });
      this.els.btnMenuFromComplete.addEventListener("click", () => {
        Audio.click();
        this.showMenu();
      });

      this.els.btnRetry.addEventListener("click", () => {
        Audio.click();
        this.startNewRun(this.selectedLevelIndex, this.endlessMode);
      });
      this.els.btnEndless.addEventListener("click", () => {
        Audio.click();
        this.startNewRun(LEVELS.length - 1, true);
      });
      this.els.btnMenuFromOver.addEventListener("click", () => {
        Audio.click();
        this.showMenu();
      });

      // Keyboard controls
      window.addEventListener("keydown", (e) => this.handleKeyDown(e));

      // On-screen D-Pad
      document.querySelectorAll("[data-dir]").forEach((btn) => {
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          this.queueDirection(btn.dataset.dir);
        });
      });

      // Touch swipe controls on canvas
      let touchStart = null;
      this.canvas.addEventListener("touchstart", (e) => {
        if (e.touches.length === 1) {
          touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
      }, { passive: true });

      this.canvas.addEventListener("touchmove", (e) => {
        if (!touchStart || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - touchStart.x;
        const dy = e.touches[0].clientY - touchStart.y;
        if (Math.hypot(dx, dy) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          this.queueDirection(dx > 0 ? "RIGHT" : "LEFT");
        } else {
          this.queueDirection(dy > 0 ? "DOWN" : "UP");
        }
        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }, { passive: true });
    }

    handleKeyDown(e) {
      const key = e.key;
      const lower = key.toLowerCase();

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(key)) {
        e.preventDefault();
      }

      if (lower === "m") {
        this.toggleSound();
        return;
      }

      if (key === " " || lower === "p") {
        if (this.state.status === "playing" || this.state.status === "paused") {
          this.togglePause();
        }
        return;
      }

      if (lower === "r" && (this.state.status === "playing" || this.state.status === "paused" || this.state.status === "gameover")) {
        this.startNewRun(this.selectedLevelIndex, this.endlessMode);
        return;
      }

      if (key === "Enter" && this.state.status === "menu") {
        if (this.els.introPage.classList.contains("hidden")) {
          if (this.isLevelUnlocked(this.selectedLevelIndex)) {
            this.startNewRun(this.selectedLevelIndex, false);
          }
        } else {
          this.showStartPage("levels");
        }
        return;
      }

      const map = {
        ArrowUp: "UP",
        w: "UP",
        ArrowDown: "DOWN",
        s: "DOWN",
        ArrowLeft: "LEFT",
        a: "LEFT",
        ArrowRight: "RIGHT",
        d: "RIGHT",
      };

      const nextDir = map[key] || map[lower];
      if (nextDir && this.state.status === "playing") {
        this.queueDirection(nextDir);
      }
    }

    queueDirection(nextDir) {
      if (this.state.status !== "playing") return;
      const queue = this.state.dirQueue;
      const lastPlanned = queue.length > 0 ? queue[queue.length - 1] : this.state.dir;
      if (nextDir === lastPlanned || OPPOSITE_DIR[lastPlanned] === nextDir) {
        return;
      }
      if (queue.length < 2) {
        queue.push(nextDir);
      }
    }

    getClearedLevelsForPace(paceKey = this.paceKey) {
      return this.save.clearedLevelsByPace[paceKey] || [];
    }

    isLevelUnlocked(levelIndex, paceKey = this.paceKey) {
      if (levelIndex < 0 || levelIndex >= LEVELS.length) return false;
      const clearedLevels = this.getClearedLevelsForPace(paceKey);
      for (let index = 0; index < levelIndex; index++) {
        if (!clearedLevels.includes(LEVELS[index].id)) return false;
      }
      return true;
    }

    getHighestUnlockedLevelIndex(paceKey = this.paceKey) {
      for (let index = LEVELS.length - 1; index > 0; index--) {
        if (this.isLevelUnlocked(index, paceKey)) return index;
      }
      return 0;
    }

    renderStartMenu() {
      this.els.startTotalBest.textContent = formatArabicNumber(this.save.highScore);
      this.els.startClearedCount.textContent = `${formatArabicNumber(this.save.clearedLevels.length)} / ${formatArabicNumber(LEVELS.length)}`;

      const grid = this.els.levelsGrid;
      grid.innerHTML = "";

      LEVELS.forEach((lvl, idx) => {
        const isCleared = this.getClearedLevelsForPace().includes(lvl.id);
        const isUnlocked = this.isLevelUnlocked(idx);
        const bestForLevel = this.save.levelBest[lvl.id] || 0;
        const card = document.createElement("button");
        card.type = "button";
        card.disabled = !isUnlocked;
        card.className = "level-card" + (idx === this.selectedLevelIndex ? " selected" : "") + (!isUnlocked ? " locked" : "");
        card.setAttribute("role", "option");
        card.setAttribute("aria-selected", String(idx === this.selectedLevelIndex));
        card.setAttribute("aria-disabled", String(!isUnlocked));

        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-num">المستوى ${formatArabicNumber(lvl.id)}</span>
            <span class="level-badge ${isCleared ? "cleared" : ""} ${!isUnlocked ? "locked" : ""}">${isCleared ? "✓ مكتمل" : isUnlocked ? `${formatArabicNumber(lvl.targetFruits)} فواكه` : "🔒 مقفل"}</span>
          </div>
          <div class="level-thumb-wrap">
            <canvas class="level-thumb" width="40" height="40"></canvas>
            <div class="level-info">
              <span class="level-name">${lvl.name}</span>
              <span class="level-meta">${!isUnlocked ? `أكمل المستوى ${formatArabicNumber(lvl.id - 1)} أولًا` : `${lvl.wrapWalls ? "حواف ملتفة" : "جدران صلبة"}${bestForLevel ? ` · الأفضل ${formatArabicNumber(bestForLevel)}` : ""}`}</span>
            </div>
          </div>
        `;

        const thumb = card.querySelector("canvas");
        Renderer.renderLevelThumbnail(thumb, lvl, GRID_SIZE);

        card.addEventListener("click", () => {
          Audio.click();
          this.selectedLevelIndex = idx;
          this.updateSelectedLevelUI();
        });

        grid.appendChild(card);
      });

      this.updateSelectedLevelUI();
    }

    updateSelectedLevelUI() {
      const cards = this.els.levelsGrid.querySelectorAll(".level-card");
      cards.forEach((c, idx) => {
        const active = idx === this.selectedLevelIndex;
        c.classList.toggle("selected", active);
        c.setAttribute("aria-selected", String(active));
      });
      const lvl = LEVELS[this.selectedLevelIndex];
      this.els.selectedLevelSummary.textContent = `المستوى ${formatArabicNumber(lvl.id)}: ${lvl.name} — ${lvl.description}`;
      this.els.btnStartGame.querySelector("span").textContent = `ابدأ المستوى ${formatArabicNumber(lvl.id)}`;
      this.els.btnStartGame.disabled = !this.isLevelUnlocked(this.selectedLevelIndex);
    }

    showStartPage(page) {
      const showLevels = page === "levels";
      this.els.introPage.classList.toggle("hidden", showLevels);
      this.els.levelsPage.classList.toggle("hidden", !showLevels);
      this.els.introPage.setAttribute("aria-hidden", String(showLevels));
      this.els.levelsPage.setAttribute("aria-hidden", String(!showLevels));
    }

    showMenu() {
      this.state.status = "menu";
      this.updateTouchControls();
      this.updatePauseControls();
      this.els.btnPause.disabled = true;
      this.hideAllModals();
      this.els.startOverlay.classList.remove("hidden");
      this.showStartPage("intro");
      this.renderStartMenu();
      this.updateHUD(false);
    }

    hideAllModals() {
      this.els.startOverlay.classList.add("hidden");
      this.els.pauseOverlay.classList.add("hidden");
      this.els.levelCompleteOverlay.classList.add("hidden");
      this.els.gameOverOverlay.classList.add("hidden");
    }

    startNewRun(levelIndex, endless = false) {
      this.selectedLevelIndex = levelIndex;
      this.startLevel(levelIndex, 0, endless);
    }

    startLevel(levelIndex, carryScore = 0, endless = false) {
      const level = LEVELS[levelIndex];
      this.endlessMode = endless;
      this.hideAllModals();
      this.renderer.clearEffects();

      const vec = DIR_VECTORS[level.spawn.dir];
      const initialSnake = [
        { x: level.spawn.x, y: level.spawn.y },
        { x: level.spawn.x - vec.x, y: level.spawn.y - vec.y },
        { x: level.spawn.x - vec.x * 2, y: level.spawn.y - vec.y * 2 },
      ];

      this.state = {
        status: "playing",
        level,
        snake: initialSnake,
        prevSnake: initialSnake.map((s) => ({ ...s })),
        dir: level.spawn.dir,
        dirQueue: [],
        pendingGrowth: 0,
        fruit: null,
        goldenFruit: null,
        score: carryScore,
        levelScore: 0,
        fruitsEatenInLevel: 0,
        combo: 0,
        comboExpiresAt: 0,
        maxLength: initialSnake.length,
      };

      this.updateTouchControls();
      this.updatePauseControls();
      this.spawnRegularFruit();
      this.tickAccumulator = 0;
      this.els.btnPause.disabled = false;
      this.els.wrapBadge.classList.toggle("hidden", !level.wrapWalls);
      this.updateHUD(false);
    }

    togglePause() {
      if (this.state.status === "playing") {
        this.state.status = "paused";
        this.els.pauseSub.textContent = `المستوى ${formatArabicNumber(this.state.level.id)}: ${this.state.level.name} · النقاط ${formatArabicNumber(this.state.score)}`;
        this.els.pauseOverlay.classList.remove("hidden");
      } else if (this.state.status === "paused") {
        this.state.status = "playing";
        this.els.pauseOverlay.classList.add("hidden");
        this.lastFrameTime = performance.now();
      }
      this.updateTouchControls();
      this.updatePauseControls();
    }

    updateTouchControls() {
      const active = this.state.status === "playing" || this.state.status === "paused";
      document.body.classList.toggle("game-active", active);
    }

    updatePauseControls() {
      const paused = this.state.status === "paused";
      const label = paused ? "متابعة اللعبة" : "إيقاف اللعبة مؤقتًا";
      const icon = paused ? "▶" : "⏸";
      this.els.btnPause.querySelector("span").textContent = icon;
      this.els.btnPause.setAttribute("aria-label", label);
      this.els.btnPause.title = label;
      this.els.touchPauseIcon.textContent = icon;
      this.els.btnTouchPause.setAttribute("aria-label", label);
      this.els.btnTouchPause.title = label;
      this.els.btnTouchPause.classList.toggle("is-paused", paused);
    }

    toggleSound() {
      this.save.muted = !this.save.muted;
      Audio.setMuted(this.save.muted);
      persistSave(this.save);
      this.updateSoundButton();
      if (!this.save.muted) Audio.click();
    }

    updateSoundButton() {
      this.els.soundIcon.textContent = this.save.muted ? "🔇" : "🔊";
    }

    getCurrentTickMs() {
      const pace = PACES[this.paceKey] || PACES.classic;
      // Gently speed up as the player eats fruits in the current level
      const progressSpeedup = Math.min(20, this.state.fruitsEatenInLevel * 1.3);
      return Math.max(58, Math.round((this.state.level.baseTickMs - progressSpeedup) * pace.multiplier));
    }

    getOccupiedSet(excludeTail = false) {
      const set = new Set();
      for (const w of this.state.level.walls) {
        set.add(`${w.x},${w.y}`);
      }
      const len = excludeTail ? this.state.snake.length - 1 : this.state.snake.length;
      for (let i = 0; i < len; i++) {
        set.add(`${this.state.snake[i].x},${this.state.snake[i].y}`);
      }
      if (this.state.fruit) {
        set.add(`${this.state.fruit.x},${this.state.fruit.y}`);
      }
      if (this.state.goldenFruit) {
        set.add(`${this.state.goldenFruit.x},${this.state.goldenFruit.y}`);
      }
      return set;
    }

    pickRandomFreeCell() {
      const occupied = this.getOccupiedSet(false);
      const free = [];
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          if (!occupied.has(`${x},${y}`)) {
            free.push({ x, y });
          }
        }
      }
      if (free.length === 0) return null;
      return free[Math.floor(Math.random() * free.length)];
    }

    pickRandomFruitType() {
      const totalWeight = FRUITS.reduce((sum, f) => sum + f.weight, 0);
      let roll = Math.random() * totalWeight;
      for (const f of FRUITS) {
        roll -= f.weight;
        if (roll <= 0) return f;
      }
      return FRUITS[0];
    }

    spawnRegularFruit() {
      const cell = this.pickRandomFreeCell();
      if (!cell) return;
      this.state.fruit = {
        x: cell.x,
        y: cell.y,
        type: this.pickRandomFruitType(),
      };
    }

    maybeSpawnGoldenFruit(nowMs) {
      if (this.state.goldenFruit) return;
      if (this.state.fruitsEatenInLevel > 0 && (this.state.fruitsEatenInLevel % 4 === 0 || Math.random() < 0.22)) {
        const cell = this.pickRandomFreeCell();
        if (!cell) return;
        this.state.goldenFruit = {
          x: cell.x,
          y: cell.y,
          type: GOLDEN_FRUIT,
          durationMs: GOLDEN_FRUIT.durationMs,
          expiresAt: nowMs + GOLDEN_FRUIT.durationMs,
        };
      }
    }

    stepSimulation(nowMs) {
      const s = this.state;
      s.prevSnake = s.snake.map((seg) => ({ ...seg }));

      if (s.dirQueue.length > 0) {
        s.dir = s.dirQueue.shift();
      }

      const vec = DIR_VECTORS[s.dir];
      let nx = s.snake[0].x + vec.x;
      let ny = s.snake[0].y + vec.y;

      // Boundary check
      if (s.level.wrapWalls) {
        nx = (nx + GRID_SIZE) % GRID_SIZE;
        ny = (ny + GRID_SIZE) % GRID_SIZE;
      } else if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) {
        this.triggerGameOver("اصطدمت بحدود الساحة.");
        return;
      }

      // Wall obstacle collision
      if (s.level.walls.some((w) => w.x === nx && w.y === ny)) {
        this.triggerGameOver("اصطدمت بحاجز حجري.");
        return;
      }

      // Check fruit hits before tail check so we know if the snake will grow on this tick
      const hitRegular = s.fruit && s.fruit.x === nx && s.fruit.y === ny;
      const hitGolden = s.goldenFruit && s.goldenFruit.x === nx && s.goldenFruit.y === ny;
      const willGrow = s.pendingGrowth > 0 || hitRegular || hitGolden;

      // Self collision (tail tip vacates if not growing)
      const bodyLimit = willGrow ? s.snake.length : s.snake.length - 1;
      for (let i = 0; i < bodyLimit; i++) {
        if (s.snake[i].x === nx && s.snake[i].y === ny) {
          this.triggerGameOver("عضضت ذيلك!");
          return;
        }
      }

      // Advance snake
      s.snake.unshift({ x: nx, y: ny });
      if (s.pendingGrowth > 0) {
        s.pendingGrowth -= 1;
      } else if (!hitRegular && !hitGolden) {
        s.snake.pop();
      }

      if (hitRegular) {
        this.handleEatFruit(s.fruit, false, nowMs);
      } else if (hitGolden) {
        s.pendingGrowth += 1; // Golden fruit gives +2 length total!
        this.handleEatFruit(s.goldenFruit, true, nowMs);
      }

      s.maxLength = Math.max(s.maxLength, s.snake.length);

      // Expire golden fruit if time elapsed
      if (s.goldenFruit && nowMs >= s.goldenFruit.expiresAt) {
        s.goldenFruit = null;
      }
    }

    handleEatFruit(fruitObj, isGolden, nowMs) {
      const s = this.state;
      const pace = PACES[this.paceKey] || PACES.classic;

      // Combo logic
      if (nowMs <= s.comboExpiresAt) {
        s.combo = Math.min(MAX_COMBO, s.combo + 1);
      } else {
        s.combo = 1;
      }
      s.comboExpiresAt = nowMs + COMBO_WINDOW_MS;

      const earned = Math.round(fruitObj.type.points * s.combo * pace.scoreMult);
      s.score += earned;
      s.levelScore += earned;

      this.renderer.spawnEatParticles(fruitObj.x, fruitObj.y, fruitObj.type.color, isGolden ? 22 : 14);
      const comboSuffix = s.combo > 1 ? ` ×${formatArabicNumber(s.combo)}` : "";
      this.renderer.spawnPopup(fruitObj.x, fruitObj.y, `+${formatArabicNumber(earned)}${comboSuffix}`, isGolden ? "#fde047" : "#a7f3d0");

      if (isGolden) {
        Audio.bonus();
        s.goldenFruit = null;
      } else {
        Audio.eat(s.combo);
        s.fruitsEatenInLevel += 1;
        s.fruit = null;
        if (this.endlessMode || s.fruitsEatenInLevel < s.level.targetFruits) {
          this.spawnRegularFruit();
          this.maybeSpawnGoldenFruit(nowMs);
        }
      }

      // Update high scores live
      if (s.score > this.save.highScore) {
        this.save.highScore = s.score;
      }
      const prevLevelBest = this.save.levelBest[s.level.id] || 0;
      if (s.levelScore > prevLevelBest) {
        this.save.levelBest[s.level.id] = s.levelScore;
      }
      persistSave(this.save);

      this.updateHUD(true);

      if (!this.endlessMode && s.fruitsEatenInLevel >= s.level.targetFruits) {
        this.triggerLevelComplete();
      }
    }

    triggerLevelComplete() {
      const s = this.state;
      const pace = PACES[this.paceKey] || PACES.classic;
      const bonus = Math.round(s.level.clearBonus * pace.scoreMult);

      s.score += bonus;
      s.levelScore += bonus;
      if (s.score > this.save.highScore) {
        this.save.highScore = s.score;
      }
      if (s.levelScore > (this.save.levelBest[s.level.id] || 0)) {
        this.save.levelBest[s.level.id] = s.levelScore;
      }
      if (!this.save.clearedLevels.includes(s.level.id)) {
        this.save.clearedLevels.push(s.level.id);
      }
      const clearedForPace = this.getClearedLevelsForPace();
      if (!clearedForPace.includes(s.level.id)) {
        clearedForPace.push(s.level.id);
      }
      persistSave(this.save);
      this.updateHUD(true);
      Audio.levelClear();

      const isFinalLevel = this.selectedLevelIndex >= LEVELS.length - 1;
      if (isFinalLevel) {
        s.status = "gameover";
        this.updateTouchControls();
        this.els.btnPause.disabled = true;
        this.els.gameOverIcon.textContent = "👑";
        this.els.gameOverTitle.textContent = "لقد أتقنت المستويات العشرة!";
        this.els.gameOverReason.textContent = "أصبحت بطل جميع ساحات الأفعى الخضراء!";
        this.els.newRecordBanner.classList.toggle("hidden", s.score < this.save.highScore || s.score === 0);
        this.els.finalScore.textContent = formatArabicNumber(s.score);
        this.els.finalBest.textContent = formatArabicNumber(this.save.highScore);
        this.els.finalLength.textContent = formatArabicNumber(s.maxLength);
        this.els.btnEndless.style.display = "inline-flex";
        this.els.gameOverOverlay.classList.remove("hidden");
        return;
      }

      s.status = "complete";
      this.updateTouchControls();
      this.els.btnPause.disabled = true;
      this.els.completeTitle.textContent = `اكتمل المستوى ${formatArabicNumber(s.level.id)}!`;
      this.els.completeSub.textContent = `اجتزت ${s.level.name} ووصل طول أفعاك إلى ${formatArabicNumber(s.snake.length)}.`;
      this.els.completeScore.textContent = formatArabicNumber(s.score);
      this.els.completeLength.textContent = formatArabicNumber(s.snake.length);
      this.els.completeBonus.textContent = `+${formatArabicNumber(bonus)}`;
      this.els.levelCompleteOverlay.classList.remove("hidden");
    }

    triggerGameOver(reason) {
      const s = this.state;
      const isNewBest = s.score > 0 && s.score >= this.save.highScore;

      s.status = "gameover";
      this.updateTouchControls();
      this.els.btnPause.disabled = true;
      this.renderer.triggerCrashFlash();
      Audio.crash();

      this.els.gameOverIcon.textContent = "💥";
      this.els.gameOverTitle.textContent = this.endlessMode ? "انتهت الجولة اللانهائية" : "انتهت اللعبة";
      this.els.gameOverReason.textContent = reason;
      this.els.newRecordBanner.classList.toggle("hidden", !isNewBest);
      this.els.finalScore.textContent = formatArabicNumber(s.score);
      this.els.finalBest.textContent = formatArabicNumber(this.save.highScore);
      this.els.finalLength.textContent = formatArabicNumber(s.maxLength);
      this.els.btnEndless.style.display = "none";
      this.els.gameOverOverlay.classList.remove("hidden");
    }

    updateHUD(animateScore) {
      const s = this.state;
      const modeTag = this.endlessMode ? " · بلا نهاية ∞" : "";
      this.els.hudLevelLabel.textContent = `المستوى ${formatArabicNumber(s.level.id)} · ${s.level.name}${modeTag}`;
      this.els.hudScore.textContent = formatArabicNumber(s.score);
      this.els.hudBest.textContent = formatArabicNumber(this.save.highScore);
      this.els.hudLength.textContent = formatArabicNumber(s.snake.length || 3);

      if (this.endlessMode) {
        this.els.hudFruits.textContent = `${formatArabicNumber(s.fruitsEatenInLevel)} مأكولة`;
        this.els.hudProgressFill.style.width = "100%";
        this.els.hudProgressTrack.setAttribute("aria-valuenow", "100");
      } else {
        const target = s.level.targetFruits;
        const pct = Math.min(100, Math.round((s.fruitsEatenInLevel / target) * 100));
        this.els.hudFruits.textContent = `${formatArabicNumber(s.fruitsEatenInLevel)} / ${formatArabicNumber(target)}`;
        this.els.hudProgressFill.style.width = `${pct}%`;
        this.els.hudProgressTrack.setAttribute("aria-valuenow", String(pct));
      }

      if (animateScore) {
        this.els.hudScore.classList.remove("bump");
        void this.els.hudScore.offsetWidth;
        this.els.hudScore.classList.add("bump");
      }
    }

    updateComboHUD(nowMs) {
      const s = this.state;
      if (s.status === "playing" && s.combo > 1 && nowMs < s.comboExpiresAt) {
        const ratio = Math.max(0, (s.comboExpiresAt - nowMs) / COMBO_WINDOW_MS);
        this.els.comboBadge.classList.remove("hidden");
        this.els.comboText.textContent = `تتابع ×${formatArabicNumber(s.combo)}`;
        this.els.comboBarFill.style.width = `${Math.round(ratio * 100)}%`;
      } else {
        this.els.comboBadge.classList.add("hidden");
      }
    }

    loop(nowMs) {
      const dtMs = Math.min(64, Math.max(0, nowMs - this.lastFrameTime));
      this.lastFrameTime = nowMs;

      if (this.state.status === "playing") {
        const tickMs = this.getCurrentTickMs();
        this.tickAccumulator += dtMs;
        while (this.tickAccumulator >= tickMs && this.state.status === "playing") {
          this.tickAccumulator -= tickMs;
          this.stepSimulation(nowMs);
        }
      }

      this.renderer.updateEffects(dtMs);
      this.updateComboHUD(nowMs);

      const interp = this.state.status === "playing"
        ? this.tickAccumulator / this.getCurrentTickMs()
        : 1;

      this.renderer.render(this.state, interp, nowMs);
      requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    new SnakeGame();
  });
})(window);
