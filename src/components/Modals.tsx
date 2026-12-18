import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CircleHelp,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Info,
  Layers,
  Printer,
  X,
} from 'lucide-react';
import {
  buildPrintableWorksheetHtml,
  buildWorksheetPuzzles,
  getWorksheetGridLayout,
  renderWorksheetToPngDataUrl,
  triggerBlobDownload,
  triggerDataUrlDownload,
} from '../game/worksheet';
import {
  PACK_DEFINITIONS,
  type Language,
  type LevelData,
  type UserProgressData,
} from '../game/types';

interface RulesModalProps {
  lang: Language;
  onClose: () => void;
}

export function RulesModal({ lang, onClose }: RulesModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative bg-neutral-900 border border-white/20 rounded-2xl max-w-lg w-full p-6 shadow-2xl text-left flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <CircleHelp className="w-5 h-5 text-emerald-400" />
            <h2 id="rules-modal-title" className="text-lg font-bold text-white">
              {lang === 'zh' ? '遊戲玩法與規則指南' : 'How to Play Connection'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'zh' ? '關閉規則指南' : 'Close rules dialog'}
            className="text-white/60 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-white/80 leading-relaxed">
          <div className="flex items-start gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
            <div className="w-7 h-7 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold text-sm shrink-0">
              1
            </div>
            <div>
              <h3 className="font-semibold text-white mb-0.5">
                {lang === 'zh' ? '配對相同怪獸' : 'Connect Matching Monsters'}
              </h3>
              <p className="text-xs text-white/70">
                {lang === 'zh'
                  ? '用滑鼠點擊或觸控按住任一顏色的小怪獸，拖曳出路徑連接到同一種顏色的另一隻怪獸。'
                  : 'Click or touch a monster, then drag a line to connect it to the matching colored monster.'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
            <div className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-sm shrink-0">
              2
            </div>
            <div>
              <h3 className="font-semibold text-white mb-0.5">
                {lang === 'zh' ? '線路互不交叉' : 'No Overlapping Lines'}
              </h3>
              <p className="text-xs text-white/70">
                {lang === 'zh'
                  ? '每條連線路徑不能與其他顏色的線條重疊或交叉。如果新線路切斷了舊線路，舊線路會自動縮短。'
                  : 'Pipes cannot cross each other. If a new path intersects an existing pipe, the previous pipe will be trimmed.'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
            <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm shrink-0">
              3
            </div>
            <div>
              <h3 className="font-semibold text-white mb-0.5">
                {lang === 'zh' ? '填滿所有格子（100% 覆蓋）' : 'Cover Every Grid Cell'}
              </h3>
              <p className="text-xs text-white/70">
                {lang === 'zh'
                  ? '要完成關卡，所有小怪獸配對成功之外，棋盤上的每一個格子都必須被填滿，不能留下任何空白格！'
                  : 'To clear the level, all pairs must be connected AND every single cell on the board must be filled.'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
            <div className="w-7 h-7 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-sm shrink-0">
              4
            </div>
            <div>
              <h3 className="font-semibold text-white mb-0.5">
                {lang === 'zh' ? '星級計分機制' : 'Star Rating System'}
              </h3>
              <p className="text-xs text-white/70">
                {lang === 'zh'
                  ? '通關速度越快，獲得星級越多：解題時間少於基準時間的 80% 可獲得完美的 3 顆星評價！'
                  : 'Faster completion earns more stars: finishing in under 80% of target time awards a perfect 3-star rating.'}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white font-medium rounded-xl text-xs transition cursor-pointer"
          >
            {lang === 'zh' ? '知道了，開始挑戰！' : "Got it, let's play!"}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Pure React JSX SVG preview of a black-and-white numbered puzzle grid (colors -> numbers 1..N).
 */
function BwPuzzlePreviewSvg({
  level,
  showSolution,
}: {
  level: LevelData;
  showSolution: boolean;
}) {
  const { size, map, solution } = level;
  const viewSize = 220;
  const margin = 8;
  const gridPx = viewSize - margin * 2;
  const tile = gridPx / size;
  const circleR = tile * 0.35;
  const fontSize = Math.round(tile * 0.48);

  return (
    <svg
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      className="w-full max-w-[180px] h-auto block mx-auto bg-white rounded"
      role="img"
      aria-label={`Level ${level.levelIndex + 1} black and white numbered grid`}
    >
      <rect x={0} y={0} width={viewSize} height={viewSize} fill="#ffffff" />
      <rect
        x={margin}
        y={margin}
        width={gridPx}
        height={gridPx}
        fill="#ffffff"
        stroke="#000000"
        strokeWidth={2.2}
      />
      {Array.from({ length: size - 1 }, (_, i) => {
        const pos = margin + (i + 1) * tile;
        return (
          <g key={i}>
            <line x1={pos} y1={margin} x2={pos} y2={margin + gridPx} stroke="#000000" strokeWidth={1} />
            <line x1={margin} y1={pos} x2={margin + gridPx} y2={pos} stroke="#000000" strokeWidth={1} />
          </g>
        );
      })}
      {showSolution &&
        solution?.map((path, cIdx) => {
          if (!path || path.length < 2) return null;
          const points = path
            .map((idx) => {
              const cx = margin + ((idx % size) + 0.5) * tile;
              const cy = margin + (Math.floor(idx / size) + 0.5) * tile;
              return `${cx.toFixed(1)},${cy.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polyline
              key={cIdx}
              points={points}
              fill="none"
              stroke="#555555"
              strokeWidth={Math.max(2.5, tile * 0.16)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}
      {map.map((color, idx) => {
        if (color === -1) return null;
        const cx = margin + ((idx % size) + 0.5) * tile;
        const cy = margin + (Math.floor(idx / size) + 0.5) * tile;
        return (
          <g key={idx}>
            <circle
              cx={cx}
              cy={cy}
              r={circleR}
              fill="#ffffff"
              stroke="#000000"
              strokeWidth={2}
            />
            <text
              x={cx}
              y={cy}
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="Arial, Helvetica, sans-serif"
              fontWeight={700}
              fontSize={fontSize}
              fill="#000000"
            >
              {color + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface PacksModalProps {
  lang: Language;
  progress: UserProgressData;
  onSelectPack: (packIndex: number) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function PacksModal({
  lang,
  progress,
  onSelectPack,
  onResetProgress,
  onClose,
}: PacksModalProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [viewMode, setViewMode] = useState<'packs' | 'worksheet'>('packs');
  const [wsPackIndex, setWsPackIndex] = useState(0);
  const [wsStartLevel, setWsStartLevel] = useState(1);
  const [wsCount, setWsCount] = useState(4);
  const [wsIncludeAnswers, setWsIncludeAnswers] = useState(true);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const previewPuzzles = useMemo(
    () =>
      buildWorksheetPuzzles({
        packIndex: wsPackIndex,
        startLevel: wsStartLevel,
        count: wsCount,
        includeAnswers: wsIncludeAnswers,
        lang,
      }),
    [wsPackIndex, wsStartLevel, wsCount, wsIncludeAnswers, lang],
  );
  const wsLayout = useMemo(() => getWorksheetGridLayout(previewPuzzles.length), [previewPuzzles.length]);

  const handleDownloadHtml = () => {
    const pack = PACK_DEFINITIONS[wsPackIndex] ?? PACK_DEFINITIONS[0];
    const html = buildPrintableWorksheetHtml({
      packIndex: wsPackIndex,
      startLevel: wsStartLevel,
      count: wsCount,
      includeAnswers: wsIncludeAnswers,
      lang,
    });
    const endLevel = Math.min(pack.totalLevels, wsStartLevel + wsCount - 1);
    const filename = `connection-worksheet-${pack.size}x${pack.size}-L${wsStartLevel}-${endLevel}.html`;
    triggerBlobDownload(filename, html, 'text/html;charset=utf-8');
    setDownloadNotice(
      lang === 'zh'
        ? `已下載黑白列印學習單（${filename}），開啟後可直接列印或存成 PDF。`
        : `Downloaded printable worksheet (${filename}). Open it to print or save as PDF.`,
    );
  };

  const handleDownloadPng = (showSolution = false) => {
    const pack = PACK_DEFINITIONS[wsPackIndex] ?? PACK_DEFINITIONS[0];
    const dataUrl = renderWorksheetToPngDataUrl(
      {
        packIndex: wsPackIndex,
        startLevel: wsStartLevel,
        count: wsCount,
        includeAnswers: wsIncludeAnswers,
        lang,
      },
      showSolution,
    );
    if (!dataUrl) return;
    const endLevel = Math.min(pack.totalLevels, wsStartLevel + wsCount - 1);
    const suffix = showSolution ? '-answers' : '';
    const filename = `connection-worksheet-${pack.size}x${pack.size}-L${wsStartLevel}-${endLevel}${suffix}.png`;
    triggerDataUrlDownload(filename, dataUrl);
    setDownloadNotice(
      lang === 'zh'
        ? `已下載黑白圖片檔（${filename}），可直接列印或貼入講義。`
        : `Downloaded B&W PNG image (${filename}) ready for monochrome printing.`,
    );
  };

  const packCards = [
    {
      index: 0,
      name: lang === 'zh' ? '紅色卡包 (Red Pack)' : 'Red Pack',
      size: '6 × 6',
      colors: 6,
      colorClass: 'from-rose-500/30 to-red-600/30 border-red-500/50 text-red-300',
      tagColor: 'bg-red-500/20 text-red-300 border-red-500/40',
      desc:
        lang === 'zh'
          ? '入門難度，適合熟悉連線機制與填滿策略'
          : 'Introductory pack, great for mastering flow & coverage',
      levelsCount: 30,
    },
    {
      index: 1,
      name: lang === 'zh' ? '橙色卡包 (Orange Pack)' : 'Orange Pack',
      size: '7 × 7',
      colors: 7,
      colorClass: 'from-amber-500/30 to-orange-600/30 border-orange-500/50 text-orange-300',
      tagColor: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
      desc:
        lang === 'zh'
          ? '中等難度，需要預留適當路徑讓所有線路延伸'
          : 'Intermediate pack, requires careful planning for corners',
      levelsCount: 30,
    },
    {
      index: 2,
      name: lang === 'zh' ? '綠色卡包 (Green Pack)' : 'Green Pack',
      size: '8 × 8',
      colors: 8,
      colorClass: 'from-emerald-500/30 to-green-600/30 border-emerald-500/50 text-emerald-300',
      tagColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      desc:
        lang === 'zh'
          ? '進階挑戰，顏色增多，盤面空間更大'
          : 'Advanced challenge with more colors and larger grid space',
      levelsCount: 30,
    },
    {
      index: 3,
      name: lang === 'zh' ? '藍色卡包 (Blue Pack)' : 'Blue Pack',
      size: '9 × 9',
      colors: 9,
      colorClass: 'from-blue-500/30 to-indigo-600/30 border-blue-500/50 text-blue-300',
      tagColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
      desc:
        lang === 'zh'
          ? '大師難度，考驗全局空間邏輯與連線路徑'
          : 'Master tier puzzles requiring high spatial awareness',
      levelsCount: 30,
    },
  ];

  const selectedWsPack = PACK_DEFINITIONS[wsPackIndex] ?? PACK_DEFINITIONS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="packs-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative bg-neutral-900 border border-white/20 rounded-2xl max-w-xl w-full p-6 shadow-2xl text-left flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            {viewMode === 'worksheet' ? (
              <Printer className="w-5 h-5 text-cyan-400 shrink-0" />
            ) : (
              <Layers className="w-5 h-5 text-indigo-400 shrink-0" />
            )}
            <h2 id="packs-modal-title" className="text-lg font-bold text-white truncate">
              {viewMode === 'worksheet'
                ? lang === 'zh'
                  ? '下載黑白數字學習單'
                  : 'Download B&W Number Worksheet'
                : lang === 'zh'
                  ? '關卡包與解鎖進度'
                  : 'Level Packs & Progression'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {viewMode === 'packs' ? (
              <button
                type="button"
                onClick={() => {
                  setDownloadNotice(null);
                  setViewMode('worksheet');
                }}
                className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'zh' ? '下載學習單' : 'Download Worksheet'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setViewMode('packs')}
                className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-white/85 rounded-lg text-xs font-medium transition cursor-pointer flex items-center gap-1 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {lang === 'zh' ? '返回關卡包' : 'Back to Packs'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'zh' ? '關閉關卡包視窗' : 'Close level packs dialog'}
              className="text-white/60 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {viewMode === 'packs' ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {packCards.map((pack) => {
                const cleared = progress.scores[pack.index]?.length ?? 0;
                return (
                  <button
                    key={pack.index}
                    type="button"
                    onClick={() => {
                      onSelectPack(pack.index);
                      onClose();
                    }}
                    className={`p-3.5 rounded-xl border bg-gradient-to-br ${pack.colorClass} flex flex-col justify-between gap-2 text-left hover:brightness-110 transition cursor-pointer`}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div>
                        <h3 className="font-bold text-white text-sm">{pack.name}</h3>
                        <span className="text-[11px] text-white/70 tabular-nums">
                          {pack.size} Grid · {pack.colors} {lang === 'zh' ? '色怪獸' : 'Colors'}
                          {cleared > 0
                            ? ` · ${cleared} ${lang === 'zh' ? '已通關' : 'Cleared'}`
                            : ''}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold whitespace-nowrap shrink-0 ${pack.tagColor}`}
                      >
                        {pack.levelsCount} {lang === 'zh' ? '關卡' : 'Levels'}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/80 leading-normal">{pack.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="bg-white/5 border border-white/10 p-3 rounded-xl flex items-center justify-between gap-3 text-xs">
              <div className="text-white/70">
                {confirmingReset
                  ? lang === 'zh'
                    ? '確定要清除所有已通關的星星與進度記錄嗎？'
                    : 'Are you sure you want to reset all stars and level progress?'
                  : lang === 'zh'
                    ? '本機記錄會自動保存您的通關星星與時間。'
                    : 'Scores and stars are automatically saved to your local browser storage.'}
              </div>
              {confirmingReset ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmingReset(false);
                    }}
                    className="px-2.5 py-1 text-white bg-red-600 hover:bg-red-500 rounded text-[11px] font-medium transition cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'zh' ? '確認清除' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="px-2.5 py-1 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 rounded text-[11px] transition cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'zh' ? '取消' : 'Cancel'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="px-2.5 py-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 border border-red-500/20 rounded text-[11px] transition cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {lang === 'zh' ? '重置所有進度' : 'Reset Progress'}
                </button>
              )}
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setDownloadNotice(null);
                  setViewMode('worksheet');
                }}
                className="text-xs text-cyan-300 hover:text-cyan-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                {lang === 'zh'
                  ? '將關卡轉為黑白數字列印學習單'
                  : 'Export levels as B&W numbered printable worksheet'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white font-medium rounded-xl text-xs transition cursor-pointer"
              >
                {lang === 'zh' ? '關閉' : 'Close'}
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-4">
            <p className="text-xs text-white/75 leading-relaxed">
              {lang === 'zh'
                ? '自動將不同顏色的小怪獸轉換為純黑白圓框數字（1～9），適合直接以黑白印表機列印作為課堂或親子邏輯練習學習單。'
                : 'Converts colored monsters into crisp black-and-white circled numbers (1–9), formatted for A4 monochrome printing.'}
            </p>

            {/* Controls Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white/5 border border-white/10 p-3.5 rounded-xl text-xs">
              <label className="flex flex-col gap-1.5">
                <span className="text-white/70 font-medium">
                  {lang === 'zh' ? '選擇卡包難度' : 'Pack Difficulty'}
                </span>
                <select
                  value={wsPackIndex}
                  onChange={(e) => {
                    setWsPackIndex(Number(e.target.value));
                    setDownloadNotice(null);
                  }}
                  className="bg-neutral-800 border border-white/20 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-cyan-400"
                >
                  {PACK_DEFINITIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({lang === 'zh' ? `數字 1–${p.colors}` : `1–${p.colors}`})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-white/70 font-medium">
                  {lang === 'zh' ? '起始關卡 (1–2000)' : 'Start Level (1–2000)'}
                </span>
                <input
                  type="number"
                  min={1}
                  max={selectedWsPack.totalLevels}
                  value={wsStartLevel}
                  onChange={(e) => {
                    const val = Math.max(
                      1,
                      Math.min(selectedWsPack.totalLevels, Number(e.target.value) || 1),
                    );
                    setWsStartLevel(val);
                    setDownloadNotice(null);
                  }}
                  className="bg-neutral-800 border border-white/20 rounded-lg px-2.5 py-1.5 text-white text-xs tabular-nums focus:outline-none focus:border-cyan-400"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-white/70 font-medium">
                  {lang === 'zh' ? '每頁題數 (1–12)' : 'Puzzles / Page (1–12)'}
                </span>
                <select
                  data-testid="worksheet-count-select"
                  value={wsCount}
                  onChange={(e) => {
                    setWsCount(Number(e.target.value));
                    setDownloadNotice(null);
                  }}
                  className="bg-neutral-800 border border-white/20 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-cyan-400"
                >
                  <option value={1}>{lang === 'zh' ? '1 題（超大單題）' : '1 puzzle (Extra Large)'}</option>
                  <option value={2}>{lang === 'zh' ? '2 題（1×2 大格）' : '2 puzzles (1×2 Large)'}</option>
                  <option value={3}>{lang === 'zh' ? '3 題（2×2 排版）' : '3 puzzles (2×2)'}</option>
                  <option value={4}>{lang === 'zh' ? '4 題（2×2 標準 A4）' : '4 puzzles (2×2 Standard)'}</option>
                  <option value={5}>{lang === 'zh' ? '5 題（2×3 排版）' : '5 puzzles (2×3)'}</option>
                  <option value={6}>{lang === 'zh' ? '6 題（2×3 練習）' : '6 puzzles (2×3 Compact)'}</option>
                  <option value={7}>{lang === 'zh' ? '7 題（3×3 排版）' : '7 puzzles (3×3)'}</option>
                  <option value={8}>{lang === 'zh' ? '8 題（3×3 緊湊）' : '8 puzzles (3×3)'}</option>
                  <option value={9}>{lang === 'zh' ? '9 題（3×3 九宮格）' : '9 puzzles (3×3 Grid)'}</option>
                  <option value={10}>{lang === 'zh' ? '10 題（3×4 排版）' : '10 puzzles (3×4)'}</option>
                  <option value={11}>{lang === 'zh' ? '11 題（3×4 排版）' : '11 puzzles (3×4)'}</option>
                  <option value={12}>{lang === 'zh' ? '12 題（3×4 滿頁上限）' : '12 puzzles (3×4 Max)'}</option>
                </select>
              </label>
            </div>

            {/* Answer key toggle */}
            <label className="flex items-center gap-2 text-xs text-white/85 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={wsIncludeAnswers}
                onChange={(e) => setWsIncludeAnswers(e.target.checked)}
                className="w-4 h-4 accent-cyan-400 rounded cursor-pointer"
              />
              <span>
                {lang === 'zh'
                  ? '附加第 2 頁黑白參考解答（灰線顯示完整路徑）'
                  : 'Include Page 2 B&W Answer Key (shows complete paths)'}
              </span>
            </label>

            {/* Live Pure B&W Preview */}
            <div className="bg-white text-black rounded-xl p-4 border border-white/20">
              <div className="flex items-center justify-between border-b-2 border-black pb-2 mb-3">
                <div>
                  <div className="text-xs font-bold">
                    {lang === 'zh'
                      ? `黑白學習單預覽 — ${selectedWsPack.name}`
                      : `B&W Worksheet Preview — ${selectedWsPack.name}`}
                  </div>
                  <div className="text-[10px] text-neutral-700 tabular-nums">
                    {lang === 'zh'
                      ? `第 ${previewPuzzles[0]?.levelNumber ?? 1}～${previewPuzzles[previewPuzzles.length - 1]?.levelNumber ?? 1} 關（共 ${previewPuzzles.length} 題）· 顏色已轉換為數字 1–${selectedWsPack.colors}`
                      : `Levels ${previewPuzzles[0]?.levelNumber ?? 1}–${previewPuzzles[previewPuzzles.length - 1]?.levelNumber ?? 1} (${previewPuzzles.length} total) · Mapped to 1–${selectedWsPack.colors}`}
                  </div>
                </div>
                <span className="text-[10px] font-bold border border-black px-1.5 py-0.5 rounded whitespace-nowrap tabular-nums">
                  A4 · {wsLayout.cols}×{wsLayout.rows}
                </span>
              </div>

              <div
                className={`grid gap-2.5 ${
                  previewPuzzles.length === 1
                    ? 'grid-cols-1 max-w-[200px] mx-auto'
                    : wsLayout.cols === 3
                      ? 'grid-cols-3'
                      : 'grid-cols-2'
                }`}
              >
                {previewPuzzles.slice(0, wsLayout.cols === 3 ? 3 : 2).map((item) => (
                  <div key={item.levelNumber} className="border border-black rounded p-2 text-center">
                    <div className="text-[11px] font-bold mb-1 tabular-nums">
                      {lang === 'zh' ? `第 ${item.levelNumber} 關` : `Level ${item.levelNumber}`}
                    </div>
                    <BwPuzzlePreviewSvg level={item.level} showSolution={false} />
                  </div>
                ))}
              </div>
              {previewPuzzles.length > (wsLayout.cols === 3 ? 3 : 2) && (
                <div className="text-[10px] text-neutral-600 text-center mt-2 tabular-nums">
                  {lang === 'zh'
                    ? `預覽前 ${wsLayout.cols === 3 ? 3 : 2} 題，下載檔包含全部 ${previewPuzzles.length} 題（單頁 ${wsLayout.cols}×${wsLayout.rows} 排版）`
                    : `Showing first ${wsLayout.cols === 3 ? 3 : 2} of ${previewPuzzles.length} puzzles (${wsLayout.cols}×${wsLayout.rows} single-page layout)`}
                </div>
              )}
            </div>

            {downloadNotice && (
              <div
                role="status"
                className="text-xs text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-lg px-3 py-2"
              >
                {downloadNotice}
              </div>
            )}

            {/* Download Action Buttons */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="px-3.5 py-2 bg-white text-black hover:bg-neutral-200 font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {lang === 'zh' ? '下載可列印學習單 (HTML)' : 'Download Printable HTML'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPng(false)}
                  className="px-3.5 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 font-semibold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {lang === 'zh' ? '下載題目圖檔 (PNG)' : 'Download Worksheet PNG'}
                </button>
                {wsIncludeAnswers && (
                  <button
                    type="button"
                    onClick={() => handleDownloadPng(true)}
                    className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white/90 font-medium rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {lang === 'zh' ? '解答圖檔 (PNG)' : 'Answer Key PNG'}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white font-medium rounded-xl text-xs transition cursor-pointer"
              >
                {lang === 'zh' ? '關閉' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface AboutModalProps {
  lang: Language;
  onClose: () => void;
}

export function AboutModal({ lang, onClose }: AboutModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative bg-neutral-900 border border-white/20 rounded-2xl max-w-md w-full p-6 shadow-2xl text-left flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-amber-400" />
            <h2 id="about-modal-title" className="text-lg font-bold text-white">
              {lang === 'zh' ? '關於 Connection 與作者' : 'About Connection'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'zh' ? '關閉關於視窗' : 'Close about dialog'}
            className="text-white/60 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-xs text-white/80 space-y-3 leading-relaxed">
          <p>
            {lang === 'zh'
              ? '《Connection》是著名的網路工程師兼創作者 Ivan Kuckir（ivan@kuckir.com）於 2013 年開發的原創經典益智遊戲。'
              : 'Connection is an original logic puzzle game developed by the legendary programmer Ivan Kuckir in 2013.'}
          </p>

          <div className="p-3 bg-white/5 rounded-xl border border-white/10 space-y-1.5">
            <div className="font-semibold text-white">
              {lang === 'zh' ? '關於 Ivan Kuckir：' : 'About Ivan Kuckir:'}
            </div>
            <p className="text-[11px] text-white/70">
              {lang === 'zh'
                ? 'Ivan Kuckir 也是全球知名免費線上圖片編輯器 Photopea (photopea.com) 以及 IvanK.js 高效能 WebGL 2D 圖形引擎的獨立開發者。'
                : 'Ivan Kuckir is also the sole creator behind Photopea (photopea.com), the renowned browser-based image editor used by millions, and the IvanK.js WebGL graphics library.'}
            </p>
          </div>

          <p className="text-[11px] text-white/60">
            {lang === 'zh'
              ? '本專案完整還原 connection.ivank.net 的遊戲體驗、視覺動畫、眼球追蹤、關卡資料與音效。'
              : 'This replica faithfully recreates the original connection.ivank.net experience with full level data, eye-tracking animations, sound effects, and responsive canvas rendering.'}
          </p>
        </div>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between">
          <a
            href="https://connection.ivank.net"
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-cyan-400 hover:underline flex items-center gap-1"
          >
            <ExternalLink className="w-3 h-3" />
            connection.ivank.net
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white/15 hover:bg-white/25 text-white font-medium rounded-xl text-xs transition cursor-pointer"
          >
            {lang === 'zh' ? '關閉' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
