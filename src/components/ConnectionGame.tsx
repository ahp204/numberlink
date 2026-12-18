import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getLevelData } from '../game/puzzleGenerator';
import {
  createSnowflakes,
  drawConnectionLogo,
  drawGameBoard,
  drawMenuBackground,
  drawWinterBackground,
  type MonsterAnimState,
  type Snowflake,
} from '../game/renderer';
import { FlowBoardModel, getStars } from '../game/rules';
import {
  PACK_DEFINITIONS,
  type GameScreen,
  type Language,
  type LevelData,
  type UserProgressData,
} from '../game/types';

interface ConnectionGameProps {
  lang: Language;
  progress: UserProgressData;
  externalPackRequest: { packIndex: number; nonce: number } | null;
  onLevelComplete: (packIndex: number, levelIndex: number, seconds: number) => void;
  onAudioActivated?: () => void;
}

function StarIcon({ filled, size = 24 }: { filled: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={filled ? 'connStarGold' : 'connStarGray'} x1="0" y1="0" x2="0" y2="1">
          {filled ? (
            <>
              <stop offset="0%" stopColor="#fff48f" />
              <stop offset="48%" stopColor="#ffbe0b" />
              <stop offset="100%" stopColor="#d97706" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#b0b7c3" />
              <stop offset="100%" stopColor="#525b68" />
            </>
          )}
        </linearGradient>
      </defs>
      <path
        d="M12 2.2l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.1l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.2z"
        fill={`url(#${filled ? 'connStarGold' : 'connStarGray'})`}
        stroke={filled ? '#92400e' : '#1f2937'}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SpeakerGlyph({ muted }: { muted: boolean }) {
  return (
    <svg
      width="56"
      height="56"
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`transition-opacity duration-200 ${muted ? 'opacity-30' : 'opacity-95'}`}
    >
      <path d="M10 24h11l14-12v40L21 40H10z" fill="#060606" stroke="#1f1f1f" strokeWidth="1.5" />
      {!muted && (
        <>
          <path
            d="M42 22c4.5 4.8 4.5 15.2 0 20"
            fill="none"
            stroke="#060606"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M49 15c8 8.8 8 25.2 0 34"
            fill="none"
            stroke="#060606"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

function createMonstersForLevel(level: LevelData): MonsterAnimState[] {
  const list: MonsterAnimState[] = [];
  for (let i = 0; i < level.map.length; i++) {
    const color = level.map[i];
    if (color !== -1) {
      const idx = list.length;
      list.push({
        cellIndex: i,
        color,
        eyeScaleL: 0.72 + ((i * 19 + color * 7) % 10) * 0.032,
        eyeScaleR: 0.72 + ((i * 31 + color * 11) % 10) * 0.032,
        pupilX: 0,
        pupilY: 0,
        targetPupilX: 0,
        targetPupilY: 0,
        blinkTimer: 2 + (idx % 5) * 0.8,
        blinkAmount: 0,
        glanceCooldown: 0.4 + (idx % 4) * 0.45,
        appearDelay: idx * 0.065,
        appearProgress: 0,
        celebrateTime: -1,
      });
    }
  }
  return list;
}

export function ConnectionGame({
  lang,
  progress,
  externalPackRequest,
  onLevelComplete,
  onAudioActivated,
}: ConnectionGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [packIndex, setPackIndex] = useState<number>(0);
  const [levelIndex, setLevelIndex] = useState<number>(0);
  const [pageOffset, setPageOffset] = useState<number>(0);
  const [showHelpPanel, setShowHelpPanel] = useState<boolean>(false);
  const [musicOn, setMusicOn] = useState<boolean>(() => soundEngine.isMusicEnabled());
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [finishSnapshot, setFinishSnapshot] = useState<{
    stars: number;
    seconds: number;
    packIndex: number;
    levelIndex: number;
  } | null>(null);

  // Refs synced to the 60fps canvas loop so React renders never tear down the RAF loop
  const screenRef = useRef<GameScreen>('TITLE');
  const modelRef = useRef<FlowBoardModel | null>(null);
  const levelRef = useRef<LevelData | null>(null);
  const monstersRef = useRef<MonsterAnimState[]>([]);
  const snowflakesRef = useRef<Snowflake[]>(createSnowflakes(34));
  const boardRectRef = useRef<{ x: number; y: number; sizePx: number }>({ x: 0, y: 0, sizePx: 0 });
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: 720, y: 450 });
  const lastCellRef = useRef<{ col: number; row: number } | null>(null);
  const startTimeRef = useRef<number>(0);
  const levelClockRef = useRef<number>(0);
  const finishTimersRef = useRef<number[]>([]);
  const callbacksRef = useRef({ onLevelComplete, onAudioActivated });

  useEffect(() => {
    callbacksRef.current = { onLevelComplete, onAudioActivated };
  }, [onLevelComplete, onAudioActivated]);

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setMusicOn(soundEngine.isMusicEnabled());
    });
  }, []);

  useEffect(() => {
    screenRef.current = screen;
    const bodyState =
      screen === 'TITLE' || screen === 'PACK_SELECT'
        ? 'title'
        : screen === 'PLAYING'
          ? 'playing'
          : 'gameover';
    document.body.dataset.state = bodyState;
  }, [screen]);

  const clearFinishTimers = useCallback(() => {
    finishTimersRef.current.forEach((id) => window.clearTimeout(id));
    finishTimersRef.current = [];
  }, []);

  const activateAudio = useCallback(() => {
    if (!soundEngine.isUnlocked()) {
      soundEngine.unlock();
      callbacksRef.current.onAudioActivated?.();
    }
  }, []);

  const startLevel = useCallback(
    (pIdx: number, lIdx: number) => {
      clearFinishTimers();
      const lv = getLevelData(pIdx, lIdx);
      const model = new FlowBoardModel(lv.size, lv.colors, lv.map);

      levelRef.current = lv;
      modelRef.current = model;
      monstersRef.current = createMonstersForLevel(lv);
      lastCellRef.current = null;
      startTimeRef.current = performance.now();
      levelClockRef.current = 0;

      setPackIndex(pIdx);
      setLevelIndex(lIdx);
      setElapsedSec(0);
      setFinishSnapshot(null);
      setShowHelpPanel(false);
      setScreen('PLAYING');
      soundEngine.setMusicMode('game');
    },
    [clearFinishTimers],
  );

  const openPack = useCallback((pIdx: number) => {
    activateAudio();
    soundEngine.playSwosh();
    setPackIndex(pIdx);
    setPageOffset(0);
    setShowHelpPanel(false);
    setScreen('PACK_SELECT');
    soundEngine.setMusicMode('menu');
  }, [activateAudio]);

  const returnToTitle = useCallback(() => {
    clearFinishTimers();
    soundEngine.playSwosh();
    setFinishSnapshot(null);
    setShowHelpPanel(false);
    setScreen('TITLE');
    soundEngine.setMusicMode('menu');
  }, [clearFinishTimers]);

  const returnToPackSelect = useCallback(() => {
    clearFinishTimers();
    soundEngine.playSwosh();
    setFinishSnapshot(null);
    setScreen('PACK_SELECT');
    soundEngine.setMusicMode('menu');
  }, [clearFinishTimers]);

  // Support external pack jumps from the Packs modal
  useEffect(() => {
    if (externalPackRequest) {
      openPack(externalPackRequest.packIndex);
    }
  }, [externalPackRequest, openPack]);

  // Support ?autostart=1 for instant gameplay verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startLevel(0, 0);
    } else {
      soundEngine.setMusicMode('menu');
    }
    return () => {
      clearFinishTimers();
      soundEngine.setMusicMode(null);
    };
  }, [startLevel, clearFinishTimers]);

  // Enter / Space starts Red Pack from TITLE screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (screenRef.current === 'TITLE' && (e.key === 'Enter' || e.key === ' ')) {
        // Only trigger if no modal is open
        if (!document.querySelector('[role="dialog"]')) {
          e.preventDefault();
          openPack(0);
        }
      } else if (e.key === 'Escape' && showHelpPanel) {
        setShowHelpPanel(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openPack, showHelpPanel]);

  // Release drawing state on window pointerup or focus loss
  useEffect(() => {
    const release = () => {
      modelRef.current?.endPath();
      lastCellRef.current = null;
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, []);

  // Main 60fps Canvas2D render & animation loop (mounted once)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || 1440;
    let height = container.clientHeight || 816;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncCanvasSize = () => {
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    syncCanvasSize();

    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();
    let lastDrawTs = 0;
    let sunburstAngle = 0;
    let logoPhase = 0;
    let logoIntroTime = 0;
    let lastRenderedSecond = -1;

    const frame = (ts: number) => {
      rafId = window.requestAnimationFrame(frame);

      // Keep frame pacing gentle on Finish screen and cap at ~30fps when idle to leave headroom
      const currentScreen = screenRef.current;
      const minIntervalMs = currentScreen === 'FINISH' ? 120 : 28;
      if (ts - lastDrawTs < minIntervalMs) {
        return;
      }
      lastDrawTs = ts;

      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (currentScreen === 'TITLE' || currentScreen === 'PACK_SELECT') {
        // Rotating sunburst background (0.2 deg/frame at 60fps => ~12 deg/sec)
        sunburstAngle += dt * ((12 * Math.PI) / 180);
        drawMenuBackground(ctx, width, height, sunburstAngle);

        if (currentScreen === 'TITLE') {
          logoPhase += dt * 3.6;
          logoIntroTime = Math.min(1.6, logoIntroTime + dt);

          const unit = Math.min(width, height) / 1024;
          const logoScale = Math.max(0.45, unit * 0.94);

          // Elastic 3D-like flip-in X scale during first 1.2s, then gentle breathing
          let scaleXMod = 0.96 + 0.04 * Math.sin(-logoPhase);
          if (logoIntroTime < 1.1) {
            const p = logoIntroTime / 1.1;
            const elastic = 1 - Math.exp(-5.5 * p) * Math.cos(p * Math.PI * 2.2);
            scaleXMod *= Math.max(0.05, elastic);
          }

          const bobY = Math.sin(logoPhase) * 14 * unit;
          const logoCenterX = width * 0.5;
          const logoCenterY = Math.max(height * 0.21, 130 * unit) + bobY;

          drawConnectionLogo(
            ctx,
            logoCenterX,
            logoCenterY,
            logoScale,
            scaleXMod,
            pointerPosRef.current.x - logoCenterX,
            pointerPosRef.current.y - logoCenterY,
          );
        }
      } else {
        // PLAYING or FINISH: Winter snowy hill scene + board + eye-tracking monsters
        const flakes = snowflakesRef.current;
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.angle += f.dAngle * dt;
          f.y += f.speed * dt;
          f.x += Math.sin(f.angle) * 0.008 * dt;
          if (f.y > 1.06) {
            f.y = -0.05;
            f.x = Math.random();
          }
          if (f.x < -0.05) f.x = 1.05;
          if (f.x > 1.05) f.x = -0.05;
        }

        drawWinterBackground(ctx, width, height, flakes);

        const model = modelRef.current;
        const lv = levelRef.current;
        if (model && lv) {
          // Board occupies 90% of min(w, h) centered cleanly in viewport
          const boardPx = Math.floor(Math.min(width * 0.88, height * 0.9));
          const boardX = Math.floor((width - boardPx) / 2);
          const boardY = Math.floor((height - boardPx) / 2);
          boardRectRef.current = { x: boardX, y: boardY, sizePx: boardPx };

          const tile = boardPx / model.size;
          const monsters = monstersRef.current;

          if (currentScreen === 'PLAYING') {
            levelClockRef.current += dt;
            const wholeSec = Math.floor(levelClockRef.current);
            if (wholeSec !== lastRenderedSecond) {
              lastRenderedSecond = wholeSec;
              setElapsedSec(wholeSec);
            }
          }

          for (let i = 0; i < monsters.length; i++) {
            const m = monsters[i];

            // Elastic pop-in
            if (m.appearDelay > 0) {
              m.appearDelay = Math.max(0, m.appearDelay - dt);
            } else if (m.appearProgress < 1) {
              m.appearProgress = Math.min(1, m.appearProgress + dt * 3.8);
            }

            // Celebration bounce timer
            if (m.celebrateTime >= 0) {
              m.celebrateTime += dt;
              if (m.celebrateTime > 0.95) {
                m.celebrateTime = -1;
              }
            }

            // Eye tracking toward cursor
            const mx = boardX + ((m.cellIndex % model.size) + 0.5) * tile;
            const my = boardY + (Math.floor(m.cellIndex / model.size) + 0.5) * tile;
            const dx = pointerPosRef.current.x - mx;
            const dy = pointerPosRef.current.y - my;
            const dist = Math.hypot(dx, dy);

            m.glanceCooldown -= dt;
            if (dist > 4) {
              m.targetPupilX = (dx / dist) * Math.min(1, dist / (tile * 1.4));
              m.targetPupilY = (dy / dist) * Math.min(1, dist / (tile * 1.4));
            }

            const lerp = Math.min(1, dt * 8);
            m.pupilX += (m.targetPupilX - m.pupilX) * lerp;
            m.pupilY += (m.targetPupilY - m.pupilY) * lerp;

            // Occasional cute blink
            m.blinkTimer -= dt;
            if (m.blinkTimer <= 0) {
              if (m.blinkTimer > -0.14) {
                m.blinkAmount = Math.sin(((-m.blinkTimer) / 0.14) * Math.PI);
              } else {
                m.blinkAmount = 0;
                m.blinkTimer = 2.6 + Math.random() * 4.5;
              }
            }
          }

          drawGameBoard(ctx, boardX, boardY, boardPx, model.size, model.paths, monsters);
        }
      }

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const clientToCell = useCallback((clientX: number, clientY: number): { col: number; row: number } | null => {
    const canvas = canvasRef.current;
    const model = modelRef.current;
    if (!canvas || !model) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const { x: bx, y: by, sizePx } = boardRectRef.current;
    if (sizePx <= 0) return null;

    const tile = sizePx / model.size;
    const col = Math.floor((x - bx) / tile);
    const row = Math.floor((y - by) / tile);
    if (col < 0 || row < 0 || col >= model.size || row >= model.size) return null;
    return { col, row };
  }, []);

  const checkModelFeedback = useCallback(() => {
    const model = modelRef.current;
    const lv = levelRef.current;
    if (!model || !lv || screenRef.current !== 'PLAYING') return;

    const changed = model.consumeChanged();
    const newPath = model.consumeNewPath();

    if (newPath) {
      soundEngine.playUnlock();
      const connectedColor = model.curc;
      for (const m of monstersRef.current) {
        if (m.color === connectedColor) {
          m.celebrateTime = 0;
        }
      }
    } else if (changed && model.drawing) {
      soundEngine.playStep();
    }

    if (model.isComplete()) {
      model.endPath();
      const finalSec = Math.max(0.1, levelClockRef.current);
      const stars = getStars(finalSec, lv.size, lv.colors);

      soundEngine.setMusicMode(null);
      soundEngine.playTada();

      // Schedule star pop "kick" sounds matching FinishScreen StarBar
      for (let s = 0; s < stars; s++) {
        const tid = window.setTimeout(() => {
          soundEngine.playKick();
        }, 550 + s * 320);
        finishTimersRef.current.push(tid);
      }

      setFinishSnapshot({
        stars,
        seconds: finalSec,
        packIndex: lv.packIndex,
        levelIndex: lv.levelIndex,
      });
      setScreen('FINISH');
      callbacksRef.current.onLevelComplete(lv.packIndex, lv.levelIndex, finalSec);
    }
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      activateAudio();
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        pointerPosRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      }

      if (screenRef.current !== 'PLAYING') return;
      const model = modelRef.current;
      if (!model) return;

      const cell = clientToCell(e.clientX, e.clientY);
      if (!cell) return;

      model.startPath(cell.col, cell.row);
      lastCellRef.current = cell;
      checkModelFeedback();
    },
    [activateAudio, clientToCell, checkModelFeedback],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        pointerPosRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      }

      if (screenRef.current !== 'PLAYING') return;
      const model = modelRef.current;
      if (!model || !model.drawing) return;

      const cell = clientToCell(e.clientX, e.clientY);
      if (!cell) return;

      const prev = lastCellRef.current;
      if (prev && (prev.col !== cell.col || prev.row !== cell.row)) {
        // Step through orthogonal intermediates if the pointer moved quickly across >1 cell
        let c = prev.col;
        let r = prev.row;
        let safety = 0;
        while ((c !== cell.col || r !== cell.row) && safety < 12 && model.drawing) {
          safety++;
          if (Math.abs(cell.col - c) >= Math.abs(cell.row - r)) {
            c += Math.sign(cell.col - c);
          } else {
            r += Math.sign(cell.row - r);
          }
          model.moveTo(c, r);
          checkModelFeedback();
        }
        lastCellRef.current = { col: c, row: r };
      } else {
        model.moveTo(cell.col, cell.row);
        lastCellRef.current = cell;
        checkModelFeedback();
      }
    },
    [clientToCell, checkModelFeedback],
  );

  const handlePointerUp = useCallback(() => {
    if (modelRef.current) {
      modelRef.current.endPath();
    }
    lastCellRef.current = null;
  }, []);

  const handleToggleMusic = useCallback(() => {
    activateAudio();
    const next = soundEngine.toggleMusic();
    setMusicOn(next);
  }, [activateAudio]);

  // Derived data for Level Select pagination (20 levels per page, progressive unlock matching ConnSelect)
  const activePack = PACK_DEFINITIONS[packIndex] ?? PACK_DEFINITIONS[0];
  const packScores = progress.scores[packIndex] ?? [];
  const clearedCount = packScores.length;
  const maxVisibleLevelIndex = Math.min(activePack.totalLevels - 1, clearedCount);
  const maxPageOffset = Math.floor(maxVisibleLevelIndex / 20) * 20;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-black select-none"
      onClick={activateAudio}
    >
      {/* Full-bleed Canvas2D Surface */}
      <canvas
        ref={canvasRef}
        data-testid="connection-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block w-full h-full touch-none cursor-pointer"
      />

      {/* Top-Left Music Toggle (TITLE & PACK_SELECT) */}
      {(screen === 'TITLE' || screen === 'PACK_SELECT') && (
        <button
          type="button"
          data-testid="title-music-toggle"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleMusic();
          }}
          aria-pressed={musicOn}
          aria-label={musicOn ? 'Mute background music' : 'Unmute background music'}
          title={musicOn ? '關閉音樂 / Mute Music (M)' : '開啟音樂 / Unmute Music (M)'}
          className="absolute top-3 left-4 z-10 p-1 rounded-xl hover:scale-105 active:scale-95 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          <SpeakerGlyph muted={!musicOn} />
        </button>
      )}

      {/* TITLE SCREEN: 4 Colored Pack Bars */}
      {screen === 'TITLE' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-end pb-[10vh] sm:pb-[12vh] px-4">
          <div className="pointer-events-auto w-full max-w-[560px] flex flex-col gap-3">
            {PACK_DEFINITIONS.map((pack, idx) => {
              const solved = Math.min(pack.totalLevels, progress.scores[idx]?.length ?? 0);
              return (
                <button
                  key={pack.id}
                  type="button"
                  data-start={idx === 0 ? 'true' : undefined}
                  onClick={() => openPack(idx)}
                  style={{
                    backgroundColor: pack.barColor,
                    animationDelay: `${0.08 + idx * 0.08}s`,
                  }}
                  className="animate-pack-in w-full h-[54px] sm:h-[62px] rounded-[20px] px-5 sm:px-6 flex items-center justify-between text-white font-bold text-2xl sm:text-[32px] leading-none shadow-lg hover:brightness-110 hover:scale-[1.015] active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span
                    className="whitespace-nowrap truncate"
                    style={{
                      fontFamily: 'Georgia, "Times New Roman", "Trebuchet MS", serif',
                      textShadow:
                        pack.id === 3 ? '0 1px 3px rgba(0,0,0,0.45)' : '0 1px 2px rgba(0,0,0,0.28)',
                    }}
                  >
                    {pack.name}
                  </span>
                  <span
                    className="tabular-nums whitespace-nowrap shrink-0 ml-4"
                    style={{
                      fontFamily: 'Georgia, "Times New Roman", "Trebuchet MS", serif',
                      textShadow:
                        pack.id === 3 ? '0 1px 3px rgba(0,0,0,0.45)' : '0 1px 2px rgba(0,0,0,0.28)',
                    }}
                  >
                    {solved}/{pack.totalLevels}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* PACK LEVEL SELECT SCREEN */}
      {screen === 'PACK_SELECT' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-between py-8 sm:py-10 px-4">
          {/* Top Pack Caption */}
          <div className="bg-black text-white font-bold text-3xl sm:text-5xl px-7 py-2.5 rounded-2xl shadow-xl">
            <span style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
              {activePack.name}
            </span>
          </div>

          {/* 5x4 Level Tiles Grid */}
          <div className="pointer-events-auto w-full max-w-[780px] grid grid-cols-5 gap-x-5 gap-y-6 my-auto py-4 justify-items-center">
            {Array.from({ length: 20 }, (_, slot) => {
              const lvIdx = pageOffset + slot;
              const isUnlocked = lvIdx <= maxVisibleLevelIndex;
              if (!isUnlocked) {
                return <div key={slot} className="w-[82px] h-[108px] sm:w-[96px] sm:h-[124px]" />;
              }
              const bestSec = packScores[lvIdx];
              const stars =
                typeof bestSec === 'number'
                  ? getStars(bestSec, activePack.size, activePack.colors)
                  : 0;

              return (
                <button
                  key={lvIdx}
                  type="button"
                  onClick={() => startLevel(packIndex, lvIdx)}
                  aria-label={`Level ${lvIdx + 1}, ${stars} stars`}
                  className="group w-[82px] sm:w-[96px] flex flex-col rounded-sm overflow-hidden shadow-xl hover:scale-110 active:scale-95 transition-transform duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <div className="w-full h-[76px] sm:h-[88px] bg-white text-black flex items-center justify-center font-bold text-3xl sm:text-4xl tabular-nums">
                    <span style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
                      {lvIdx + 1}
                    </span>
                  </div>
                  <div className="w-full h-[30px] sm:h-[34px] bg-black flex items-center justify-center gap-0.5 px-1">
                    {[0, 1, 2].map((s) => (
                      <StarIcon key={s} filled={s < stars} size={22} />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Bottom Pagination: <  Home  > */}
          <div className="pointer-events-auto flex items-center gap-4 pb-2">
            <button
              type="button"
              onClick={() => setPageOffset((prev) => Math.max(0, prev - 20))}
              disabled={pageOffset === 0}
              aria-label="Previous page of levels"
              className="bg-black text-white font-bold text-3xl sm:text-4xl px-5 py-2 rounded-xl hover:bg-neutral-800 disabled:opacity-45 transition cursor-pointer disabled:cursor-default"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              &lt;
            </button>
            <button
              type="button"
              onClick={returnToTitle}
              className="bg-black text-white font-bold text-3xl sm:text-4xl px-7 py-2 rounded-xl hover:bg-neutral-800 transition cursor-pointer"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setPageOffset((prev) => Math.min(maxPageOffset, prev + 20))}
              disabled={pageOffset >= maxPageOffset}
              aria-label="Next page of levels"
              className="bg-black text-white font-bold text-3xl sm:text-4xl px-5 py-2 rounded-xl hover:bg-neutral-800 disabled:opacity-45 transition cursor-pointer disabled:cursor-default"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              &gt;
            </button>
          </div>
        </div>
      )}

      {/* Bottom-Right In-Game Help Button (TITLE & PACK_SELECT) */}
      {(screen === 'TITLE' || screen === 'PACK_SELECT') && (
        <button
          type="button"
          onClick={() => {
            activateAudio();
            soundEngine.playSwosh();
            setShowHelpPanel((v) => !v);
          }}
          className="absolute bottom-4 right-4 z-20 bg-black text-white font-bold text-2xl sm:text-3xl px-5 py-2 rounded-xl hover:bg-neutral-800 transition cursor-pointer shadow-lg focus-visible:outline-2 focus-visible:outline-amber-400"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          Help
        </button>
      )}

      {/* Slide-Down In-Game Help Panel (matches HelpPanel in original Connection) */}
      {(screen === 'TITLE' || screen === 'PACK_SELECT') && showHelpPanel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How to solve Connection"
          className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-black/45"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowHelpPanel(false);
          }}
        >
          <div className="animate-finish-in bg-black border border-white/15 rounded-[44px] max-w-[660px] w-full px-8 sm:px-12 py-10 sm:py-12 text-white shadow-2xl">
            <h2
              className="text-3xl sm:text-4xl font-bold text-center mb-6"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              How to solve Connection
            </h2>
            <p
              className="text-xl sm:text-2xl leading-relaxed text-white/95 text-justify"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              There is a magic square grid and tiny monsters are all over it. Your job is to connect
              each two monsters having the same color with a line. Connection lines should not cross
              each other.
            </p>
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setShowHelpPanel(false)}
                className="px-6 py-2 bg-white/15 hover:bg-white/25 rounded-xl text-sm font-semibold text-white transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PLAYING HUD: Top-Left Level, Timer & Music Toggle, Bottom-Left Back */}
      {(screen === 'PLAYING' || screen === 'FINISH') && (
        <>
          <div className="pointer-events-none absolute top-4 left-5 z-10 flex flex-col items-start gap-2.5">
            <div
              data-testid="level-label"
              className="bg-black text-white font-bold text-2xl sm:text-[28px] leading-none px-4 py-2 rounded-xl shadow-lg"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Level {levelIndex + 1}
            </div>
            <div
              data-testid="timer-label"
              className="bg-black text-white font-bold text-2xl sm:text-[28px] leading-none px-4 py-2 rounded-xl shadow-lg tabular-nums"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              {elapsedSec} sec
            </div>
            <button
              type="button"
              data-testid="ingame-music-toggle"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleMusic();
                e.currentTarget.blur();
              }}
              aria-pressed={musicOn}
              aria-label={
                musicOn
                  ? lang === 'zh'
                    ? '關閉遊戲音樂'
                    : 'Mute game music'
                  : lang === 'zh'
                    ? '開啟遊戲音樂'
                    : 'Unmute game music'
              }
              title={
                musicOn
                  ? lang === 'zh'
                    ? '關閉音樂 (M)'
                    : 'Mute Music (M)'
                  : lang === 'zh'
                    ? '開啟音樂 (M)'
                    : 'Unmute Music (M)'
              }
              className="pointer-events-auto bg-black hover:bg-neutral-800 text-white font-bold text-sm sm:text-base leading-none px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-2 transition cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {musicOn ? (
                <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span>
                {musicOn
                  ? lang === 'zh'
                    ? '音樂：開'
                    : 'Music: ON'
                  : lang === 'zh'
                    ? '音樂：關'
                    : 'Music: OFF'}
              </span>
            </button>
          </div>

          {screen === 'PLAYING' && (
            <button
              type="button"
              onClick={returnToPackSelect}
              className="absolute bottom-12 left-5 z-10 bg-black text-white font-bold text-2xl sm:text-[28px] leading-none px-5 py-2.5 rounded-xl hover:bg-neutral-800 transition shadow-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Back
            </button>
          )}
        </>
      )}

      {/* FINISH / VICTORY SCREEN (Cinematic letterbox bars + Well done! + 3 Stars + Back/Restart/Next) */}
      {screen === 'FINISH' && finishSnapshot && (
        <div
          className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Level Complete"
        >
          {/* Top cinematic letterbox bar */}
          <div className="w-full h-[18%] bg-black transition-all duration-300" />

          {/* Center celebration cluster */}
          <div className="flex-1 bg-black/45 flex flex-col items-center justify-center gap-6 px-4">
            <div
              className="animate-finish-in bg-black text-white font-bold text-4xl sm:text-6xl px-8 py-4 rounded-2xl shadow-2xl"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Well done!
            </div>

            {/* 3-Star Bar */}
            <div
              data-testid="finish-stars"
              data-stars={finishSnapshot.stars}
              className="flex items-center gap-4 sm:gap-6"
            >
              {[0, 1, 2].map((idx) => {
                const earned = idx < finishSnapshot.stars;
                return (
                  <div
                    key={idx}
                    className={earned ? 'animate-star-pop' : ''}
                    style={earned ? { animationDelay: `${0.35 + idx * 0.28}s` } : undefined}
                  >
                    <StarIcon filled={earned} size={76} />
                  </div>
                );
              })}
            </div>

            {/* Button Bar: Back / Restart / Next */}
            <div
              className="animate-finish-in flex items-center gap-5 sm:gap-7 mt-2"
              style={{ animationDelay: '0.25s' }}
            >
              <button
                type="button"
                onClick={returnToPackSelect}
                aria-label="Back to level select"
                title="Levels"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 border-2 border-amber-900 shadow-xl flex items-center justify-center text-neutral-950 hover:brightness-110 hover:scale-105 active:scale-95 transition cursor-pointer"
              >
                <ArrowLeft className="w-9 h-9 stroke-[2.8]" />
              </button>

              <button
                type="button"
                onClick={() => startLevel(finishSnapshot.packIndex, finishSnapshot.levelIndex)}
                aria-label="Restart level"
                title="Restart"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 border-2 border-amber-900 shadow-xl flex items-center justify-center text-neutral-950 hover:brightness-110 hover:scale-105 active:scale-95 transition cursor-pointer"
              >
                <RotateCw className="w-9 h-9 stroke-[2.8]" />
              </button>

              <button
                type="button"
                data-start="true"
                onClick={() => {
                  const nextIdx = Math.min(
                    activePack.totalLevels - 1,
                    finishSnapshot.levelIndex + 1,
                  );
                  startLevel(finishSnapshot.packIndex, nextIdx);
                }}
                aria-label="Next level"
                title="Next Level"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 border-2 border-amber-900 shadow-xl flex items-center justify-center text-neutral-950 hover:brightness-110 hover:scale-105 active:scale-95 transition cursor-pointer"
              >
                <ArrowRight className="w-9 h-9 stroke-[2.8]" />
              </button>
            </div>
          </div>

          {/* Bottom cinematic letterbox bar */}
          <div className="w-full h-[18%] bg-black transition-all duration-300" />
        </div>
      )}
    </div>
  );
}
