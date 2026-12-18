import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CircleHelp,
  ExternalLink,
  Globe,
  Info,
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ConnectionGame } from './components/ConnectionGame';
import { AboutModal, PacksModal, RulesModal } from './components/Modals';
import { soundEngine } from './game/audio';
import {
  createDefaultProgress,
  loadUserProgress,
  recordLevelCompletion,
  saveUserProgress,
} from './game/rules';
import { STORAGE_KEY, type Language, type UserProgressData } from './game/types';

export default function App() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showPacks, setShowPacks] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [barCollapsed, setBarCollapsed] = useState(false);
  const [lang, setLang] = useState<Language>('zh');
  const [gameKey, setGameKey] = useState(0);
  const [progress, setProgress] = useState<UserProgressData>(() => loadUserProgress());
  const [externalPackRequest, setExternalPackRequest] = useState<{
    packIndex: number;
    nonce: number;
  } | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [musicOn, setMusicOn] = useState(() => soundEngine.isMusicEnabled());

  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setMusicOn(soundEngine.isMusicEnabled());
      setAudioUnlocked(soundEngine.isUnlocked());
    });
  }, []);

  const refreshProgress = useCallback(() => {
    setProgress(loadUserProgress());
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === STORAGE_KEY) {
        refreshProgress();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [refreshProgress]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => setIsFullscreen(false));
      } else {
        setIsFullscreen(false);
      }
    } else if (rootRef.current?.requestFullscreen) {
      rootRef.current.requestFullscreen().catch(() => setIsFullscreen((prev) => !prev));
    } else {
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  const reloadGame = useCallback(() => {
    setExternalPackRequest(null);
    setGameKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'r' || e.key === 'R') {
        reloadGame();
      } else if (e.key === 'm' || e.key === 'M') {
        soundEngine.unlock();
        soundEngine.toggleMusic();
      } else if (e.key === '?' || e.key === 'h' || e.key === 'H') {
        setShowRules((v) => !v);
      } else if (e.key === 'Escape') {
        setShowRules(false);
        setShowPacks(false);
        setShowAbout(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleFullscreen, reloadGame]);

  const handleLevelComplete = useCallback(
    (packIndex: number, levelIndex: number, seconds: number) => {
      setProgress((prev) => {
        const next = recordLevelCompletion(prev, packIndex, levelIndex, seconds);
        saveUserProgress(next);
        return next;
      });
    },
    [],
  );

  const handleResetProgress = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    const fresh = createDefaultProgress();
    saveUserProgress(fresh);
    setProgress(fresh);
    setExternalPackRequest(null);
    setGameKey((k) => k + 1);
  }, []);

  const handleSelectPackFromModal = useCallback((packIndex: number) => {
    setExternalPackRequest({ packIndex, nonce: Date.now() });
  }, []);

  return (
    <div
      ref={rootRef}
      className="relative w-screen h-screen bg-black text-white overflow-hidden select-none flex flex-col font-sans"
      style={{
        fontFamily: '"Trebuchet MS", "Lucida Grande", "Lucida Sans Unicode", Tahoma, sans-serif',
      }}
    >
      {/* Main Game Viewport */}
      <div
        className={`relative w-full transition-all duration-300 ${
          barCollapsed || isFullscreen ? 'h-full flex-1' : 'h-[calc(100vh-84px)]'
        }`}
      >
        <ConnectionGame
          key={gameKey}
          lang={lang}
          progress={progress}
          externalPackRequest={externalPackRequest}
          onLevelComplete={handleLevelComplete}
          onAudioActivated={() => setAudioUnlocked(true)}
        />

        {/* Top-Right Floating Control Card */}
        <div className="absolute top-3 right-3 z-30 flex flex-col items-end gap-2 pointer-events-auto">
          <div className="bg-black/80 border border-white/20 rounded-xl px-3 py-2 text-right shadow-2xl flex flex-col gap-1.5 min-w-[190px]">
            <div className="flex items-center justify-between pb-1.5 border-b border-white/15">
              <span className="text-xs font-bold tracking-wider text-amber-300 uppercase flex items-center gap-1 whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Connection
              </span>
              <span className="text-[10px] bg-white/10 px-1.5 py-0.5 rounded text-white/70 whitespace-nowrap">
                HTML5
              </span>
            </div>

            <div className="flex items-center justify-end gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
                title={lang === 'zh' ? '切換英文 / Switch to English' : '切換中文 / Switch to Chinese'}
                className="p-1.5 hover:bg-white/20 rounded-lg text-white/80 hover:text-white transition cursor-pointer flex items-center gap-1 text-xs"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-[11px] font-semibold">{lang === 'zh' ? 'EN' : '中'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRules(true)}
                title={lang === 'zh' ? '遊戲玩法說明 (H)' : 'How to Play (H)'}
                aria-label={lang === 'zh' ? '遊戲玩法說明 (H)' : 'How to Play (H)'}
                className="p-1.5 hover:bg-white/20 rounded-lg text-white/80 hover:text-white transition cursor-pointer"
              >
                <CircleHelp className="w-4 h-4 text-emerald-400" />
              </button>

              <button
                type="button"
                onClick={() => setShowPacks(true)}
                title={lang === 'zh' ? '關卡包列表' : 'Level Packs'}
                aria-label={lang === 'zh' ? '關卡包列表' : 'Level Packs'}
                className="p-1.5 hover:bg-white/20 rounded-lg text-white/80 hover:text-white transition cursor-pointer"
              >
                <Layers className="w-4 h-4 text-indigo-400" />
              </button>

              <button
                type="button"
                onClick={reloadGame}
                title={lang === 'zh' ? '重新加載遊戲 (R)' : 'Restart Game (R)'}
                aria-label={lang === 'zh' ? '重新加載遊戲 (R)' : 'Restart Game (R)'}
                className="p-1.5 hover:bg-white/20 rounded-lg text-white/80 hover:text-white transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-orange-400" />
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                title={lang === 'zh' ? '切換全螢幕 (F)' : 'Toggle Fullscreen (F)'}
                aria-label={lang === 'zh' ? '切換全螢幕 (F)' : 'Toggle Fullscreen (F)'}
                className="p-1.5 hover:bg-white/20 rounded-lg text-white/80 hover:text-white transition cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4 text-rose-400" />
                ) : (
                  <Maximize2 className="w-4 h-4 text-cyan-400" />
                )}
              </button>
            </div>

            <div className="flex flex-col gap-1 text-[11px] text-white/70 pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowAbout(true)}
                className="hover:text-white text-left transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Info className="w-3 h-3 text-white/50 shrink-0" />
                {lang === 'zh' ? '關於本遊戲 & Ivan Kuckir' : 'About & Ivan Kuckir'}
              </button>
              <a
                href="https://ivank.net"
                target="_blank"
                rel="noreferrer"
                className="hover:text-amber-300 text-left transition flex items-center gap-1 font-semibold whitespace-nowrap"
              >
                <ExternalLink className="w-3 h-3 text-amber-400 shrink-0" />
                ivank.net (Author)
              </a>
            </div>
          </div>
        </div>

        {/* Bottom-Left Audio Activation & Quick Music Toggle Badge */}
        <div className="absolute bottom-3 left-3 z-20 pointer-events-auto">
          <button
            type="button"
            data-testid="audio-status-badge"
            onClick={() => {
              if (!soundEngine.isUnlocked()) {
                soundEngine.unlock();
                setAudioUnlocked(true);
              } else {
                soundEngine.toggleMusic();
              }
            }}
            aria-label={
              !audioUnlocked
                ? lang === 'zh'
                  ? '點擊啟用音效（音樂預設關閉）'
                  : 'Click to enable SFX (music off by default)'
                : musicOn
                  ? lang === 'zh'
                    ? '點擊關閉音樂'
                    : 'Click to mute music'
                  : lang === 'zh'
                    ? '點擊開啟音樂'
                    : 'Click to unmute music'
            }
            className="bg-black/70 hover:bg-black/85 border border-white/15 rounded-lg px-2.5 py-1 text-[11px] text-white/80 flex items-center gap-1.5 transition cursor-pointer"
          >
            {musicOn ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            <span>
              {!audioUnlocked
                ? lang === 'zh'
                  ? '音效：開 · 音樂：關（點擊啟用）'
                  : 'SFX: ON · Music: OFF (click to enable)'
                : musicOn
                  ? lang === 'zh'
                    ? '音效：開 · 音樂：開（點擊關音樂）'
                    : 'SFX: ON · Music: ON (click to mute)'
                  : lang === 'zh'
                    ? '音效：開 · 音樂：關（點擊開音樂）'
                    : 'SFX: ON · Music: OFF (click to enable music)'}
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Collapsible Info Bar */}
      {!isFullscreen && (
        <div
          className={`relative z-20 w-full bg-neutral-950/95 border-t border-white/15 px-4 transition-all duration-300 flex flex-col justify-center ${
            barCollapsed ? 'h-6 py-0' : 'h-[84px] py-2'
          }`}
        >
          <button
            type="button"
            onClick={() => setBarCollapsed((v) => !v)}
            className="absolute -top-6 left-1/2 -translate-x-1/2 bg-neutral-900 border-t border-x border-white/20 text-white/70 hover:text-white px-3 py-0.5 rounded-t-md text-[10px] flex items-center gap-1 cursor-pointer transition shadow-lg whitespace-nowrap"
          >
            {barCollapsed ? (
              <>
                <ChevronUp className="w-3 h-3" />
                {lang === 'zh' ? '展開資訊欄' : 'Show Bar'}
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" />
                {lang === 'zh' ? '收起資訊欄' : 'Hide Bar'}
              </>
            )}
          </button>

          {!barCollapsed && (
            <div className="max-w-6xl mx-auto w-full flex items-center justify-between gap-4 text-xs">
              <div className="flex flex-col gap-0.5 max-w-lg min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-bold text-sm text-white tracking-wide whitespace-nowrap">
                    Connection
                  </h1>
                  <span className="text-[11px] text-white/50">|</span>
                  <span className="text-[11px] text-amber-300 font-medium truncate">
                    {lang === 'zh'
                      ? '經典同色怪獸連線益智遊戲'
                      : 'Classic Monster Flow Logic Puzzle'}
                  </span>
                </div>
                <p className="text-white/70 text-[11px] leading-tight truncate sm:whitespace-normal">
                  {lang === 'zh'
                    ? '將相同顏色的小怪物連成一線，線條不能交叉，填滿所有格子以獲得 3 顆星通關！'
                    : 'Connect same-colored monsters without crossing lines. Cover 100% of the grid to earn 3 stars!'}
                </p>
              </div>

              <div className="hidden md:flex items-center gap-4 bg-white/5 px-3 py-1.5 rounded-lg border border-white/10 text-[11px] shrink-0">
                <div className="flex items-center gap-1.5 text-white/80 whitespace-nowrap">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span>{lang === 'zh' ? '4 大卡包 · 120+ 關卡' : '4 Packs · 120+ Levels'}</span>
                </div>
                <div className="w-px h-3 bg-white/20" />
                <div className="text-white/60 whitespace-nowrap">
                  {lang === 'zh' ? '操作：點擊並拖曳連線' : 'Controls: Click & Drag to connect'}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowRules(true)}
                  className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded text-[11px] font-medium transition cursor-pointer whitespace-nowrap"
                >
                  {lang === 'zh' ? '規則指南' : 'Rules'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPacks(true)}
                  className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 rounded text-[11px] font-medium transition cursor-pointer whitespace-nowrap"
                >
                  {lang === 'zh' ? '關卡情報' : 'Packs'}
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="px-2.5 py-1 bg-cyan-600/30 hover:bg-cyan-600/40 text-cyan-200 border border-cyan-500/30 rounded text-[11px] font-medium transition cursor-pointer flex items-center gap-1 whitespace-nowrap"
                >
                  <Maximize2 className="w-3 h-3" />
                  {lang === 'zh' ? '全螢幕' : 'Full'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {showRules && <RulesModal lang={lang} onClose={() => setShowRules(false)} />}
      {showPacks && (
        <PacksModal
          lang={lang}
          progress={progress}
          onSelectPack={handleSelectPackFromModal}
          onResetProgress={handleResetProgress}
          onClose={() => setShowPacks(false)}
        />
      )}
      {showAbout && <AboutModal lang={lang} onClose={() => setShowAbout(false)} />}
    </div>
  );
}
