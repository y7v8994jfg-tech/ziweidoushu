'use client';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { ZiweiChart, Palace, Star } from '@/lib/ziwei/types';
import { BRANCHES, STEMS, PALACE_NAMES_ORDER, SI_HUA_TABLE } from '@/lib/ziwei/constants';
import { boshiShenName, jiangQianShenName, suiQianShenName } from '@/lib/ziwei/shier-shen';
import PalaceCell from './PalaceCell';
import TimeNav, { type TimeView, getYearStemIndex, getYearBranch, buildSiHuaOverlay } from './TimeNav';

interface ChartBoardProps {
  chart: ZiweiChart;
  onStarSelect?: (star: Star, palace: Palace) => void;
  onPalaceSelect?: (palace: Palace) => void;
  onSiHuaClick?: (starName: string, siHua: string, view: TimeView) => void;
}

const BRANCH_GRID_POS: Record<number, [number, number]> = {
  5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4],
  4: [2, 1], 9: [2, 4],
  3: [3, 1], 10: [3, 4],
  2: [4, 1], 1: [4, 2], 0: [4, 3], 11: [4, 4],
};

// 每个地支宫位在网格中的中心坐标（百分比）
const BRANCH_SVG_POS: Record<number, [number, number]> = {
  5: [12.5, 12.5], 6: [37.5, 12.5], 7: [62.5, 12.5], 8: [87.5, 12.5],
  4: [12.5, 37.5],                                      9: [87.5, 37.5],
  3: [12.5, 62.5],                                     10: [87.5, 62.5],
  2: [12.5, 87.5], 1: [37.5, 87.5], 0: [62.5, 87.5], 11: [87.5, 87.5],
};

// 绕盘面顺时针排列（用于三方四正四边形排序）
const CLOCKWISE_INDEX: Record<number, number> = {
  5: 0, 6: 1, 7: 2, 8: 3,
  9: 4, 10: 5,
  11: 6, 0: 7, 1: 8, 2: 9,
  3: 10, 4: 11,
};

function sortClockwise(branches: number[]): number[] {
  return [...branches].sort((a, b) => CLOCKWISE_INDEX[a] - CLOCKWISE_INDEX[b]);
}

/** 三方四正：本宫 + 对宫 + 两个三合宫 */
function getSanFangSiZheng(branch: number): [number, number, number, number] {
  return [
    branch,
    (branch + 6) % 12,   // 对宫
    (branch + 4) % 12,   // 三合1
    (branch + 8) % 12,   // 三合2
  ];
}

const ANIMATION_ORDER = [5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4];

// ── 自化箭头数据 ──
interface SelfSihuaArrow {
  fromBranch: number;
  toBranch?: number;        // 向心：对宫 branch
  borderPoint?: [number, number]; // 离心：边框端点 (%)
  kind: '向心' | '离心';
  starName: string;
  sihuaType: 'A' | 'B' | 'C' | 'D';
}

const SIA_COLORS: Record<string, string> = { A: '#22c55e', B: '#a855f7', C: '#3b82f6', D: '#ef4444' };

/** 离心箭头外边框端点（百分比坐标） */
const BRANCH_BORDER_POINTS: Record<number, [number, number]> = {
  6:  [0, 12.5],     // 寅 → 左边框
  7:  [0, 12.5],    // 卯 → 左边框
  8:  [100, 12.5],   // 辰 → 右边框
  9:  [100, 37.5],   // 巳 → 右边框
  10: [75, 0],       // 午 → L形：右→上
  11: [75, 0],       // 未 → L形：右→上
  0:  [62.5, 100],   // 申 → 下边框
  1:  [37.5, 100],   // 酉 → 下边框
  2:  [12.5, 100],   // 戌 → 下边框
  3:  [0, 62.5],     // 亥 → 左边框
  4:  [25, 100],     // 子 → L形：右→下
  5:  [25, 100],     // 丑 → L形：右→下
};

/** 离心L形拐点 x 坐标（子丑午未四角，向右起始后拐弯） */
const BRANCH_BEND_X: Record<number, number> = {
  4: 50,    // 子：右边界 x=50
  5: 50,    // 丑：右边界 x=50
  10: 75,   // 午：右边界 x=75
  11: 75,   // 未：右边界 x=75
};

/** L形离心：子丑向下/午未向上 */
const BRANCH_BEND_DIR: Record<number, 1 | -1> = {
  4: 1, 5: 1,     // 子丑 → 向下
  10: -1, 11: -1, // 午未 → 向上
};

/** 计算所有宫位的自化箭头（向心 + 离心） */
function computeSelfSihuaArrows(chart: ZiweiChart): SelfSihuaArrow[] {
  const arrows: SelfSihuaArrow[] = [];
  const palaceMap: Record<number, Palace> = {};
  chart.palaces.forEach(p => { palaceMap[p.branch] = p; });

  for (const palace of chart.palaces) {
    const B = palace.branch;
    const opp = (B + 6) % 12;
    const targets = SI_HUA_TABLE[palace.stem];
    if (!targets) continue;
    const oppPalace = palaceMap[opp];
    const oppStarNames = new Set(oppPalace?.stars.map(s => s.name) || []);
    const selfStarNames = new Set(palace.stars.map(s => s.name) || []);

    const T: string[] = ['A', 'B', 'C', 'D'];
    for (let ti = 0; ti < targets.length; ti++) {
      const starName = targets[ti];
      const st = T[ti] as 'A' | 'B' | 'C' | 'D';
      // 向心：四化飞到对宫
      if (oppStarNames.has(starName)) {
        arrows.push({ fromBranch: B, toBranch: opp, kind: '向心', starName, sihuaType: st });
      }
      // 离心：四化飞回本宫
      if (selfStarNames.has(starName)) {
        arrows.push({ fromBranch: B, kind: '离心', starName, sihuaType: st });
      }
    }
  }
  // 去重：同一宫位同方向只画一条
  const seen = new Set<string>();
  return arrows.filter(a => {
    const key = `${a.fromBranch}-${a.kind}-${a.toBranch ?? 'border'}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function ChartBoard({ chart, onStarSelect, onPalaceSelect, onSiHuaClick }: ChartBoardProps) {
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [timeView, setTimeView] = useState<TimeView>('mingpan');
  const [liunianYear, setLiunianYear] = useState<number>(new Date().getFullYear());
  const [daXianIndex, setDaXianIndex] = useState<number>(chart.currentDaXianIndex >= 0 ? chart.currentDaXianIndex : 0);

  const palaceMap: Record<number, Palace> = {};
  chart.palaces.forEach(p => { palaceMap[p.branch] = p; });

  // 计算当前叠加四化数据：点击宫位→该宫天干飞四化（所有视图通用）；未点击→自动显示大限/流年四化
  // ★ 跟随 daXianIndex state（用户切换大限时同步更新），而非静态 currentDaXianIndex
  const currentDx = daXianIndex >= 0 && daXianIndex < (chart.daXians?.length ?? 0) ? chart.daXians[daXianIndex] : undefined;
  const overlayData: Record<string, string> = (() => {
    // 优先：点击了宫位 → 该宫天干飞四化（本命/大限/流年通用）
    if (selectedBranch !== null) {
      const selPalace = palaceMap[selectedBranch];
      if (selPalace) return buildSiHuaOverlay(selPalace.stem);
    }
    // 未点击时的默认四化
    if (timeView === 'daxian' && currentDx) {
      const dxPalace = chart.palaces.find(p => p.branch === currentDx.palaceBranch);
      if (dxPalace) return buildSiHuaOverlay(dxPalace.stem);
    }
    if (timeView === 'liunian') {
      return buildSiHuaOverlay(getYearStemIndex(liunianYear));
    }
    return {};
  })();
  // 标签：点击→"飞·天干"，大限默认→"限·天干"，流年默认→"年·天干"
  let overlayLabel: string | undefined;
  if (selectedBranch !== null) {
    const selPalace = palaceMap[selectedBranch];
    if (selPalace) overlayLabel = `飞·${STEMS[selPalace.stem]}`;
  }
  if (!overlayLabel && timeView === 'daxian' && currentDx) {
    const dxPalace = chart.palaces.find(p => p.branch === currentDx.palaceBranch);
    if (dxPalace) overlayLabel = `限·${STEMS[dxPalace.stem]}`;
  }
  if (!overlayLabel && timeView === 'liunian') {
    const yi = getYearStemIndex(liunianYear);
    overlayLabel = `年·${STEMS[yi]}`;
  }

  // 十二神煞只在展示层计算：岁前/将前按当前视图支，博士始终按生年干与性别。
  const shierShenAnchor = timeView === 'liunian'
    ? (((liunianYear - 4) % 12) + 12) % 12
    : timeView === 'daxian' && currentDx
    ? currentDx.palaceBranch
    : chart.lunarInfo.yearBranch;

  // 流月计算（iztro算法）：流年地支逆数到生月，再顺数到生时=正月所在宫，之后每月一宫
  const liuMonthMap: Record<number, number> = (() => {
    if (timeView !== 'liunian') return {};
    const yearlyIdx = ((liunianYear - 4) % 12 + 12) % 12;
    const birthMonthAbs = Math.abs(chart.lunarInfo.lunarMonth);
    const leapAdj = chart.lunarInfo.isLeapMonth && chart.lunarInfo.lunarDay > 15 ? 1 : 0;
    const hourIdx = chart.birthInfo.hour;
    const map: Record<number, number> = {};
    for (let m = 1; m <= 12; m++) {
      const p = ((yearlyIdx - (birthMonthAbs + leapAdj) + hourIdx + m) % 12 + 12) % 12;
      map[p] = m;
    }
    return map;
  })();

  const handlePalaceClick = (branch: number) => {
    const isDeselecting = selectedBranch === branch;
    setSelectedBranch(prev => prev === branch ? null : branch);
    if (!isDeselecting) {
      const palace = palaceMap[branch];
      if (palace) onPalaceSelect?.(palace);
    }
  };

  // 三方四正（仅本命盘视图；大限/流年取消点击宫位查看三方四正，但保留飞星四化）
  const sanFangBranches = selectedBranch !== null && timeView === 'mingpan' ? getSanFangSiZheng(selectedBranch) : null;
  const sanFangSet = sanFangBranches ? new Set(sanFangBranches) : null;

  // 宫位叠加：大限/流年命宫 → 各宫位对应的十二宫名
  const getPalaceOverlay = (B: number): Record<number, string> => {
    const overlays: Record<number, string> = {};
    for (let b = 0; b < 12; b++) {
      overlays[b] = PALACE_NAMES_ORDER[(B - b + 12) % 12];
    }
    return overlays;
  };

  // ★ 自化箭头（仅大限视图）
  const selfSihuaArrows = timeView === 'daxian' ? computeSelfSihuaArrows(chart) : [];
  let palaceOverlays: Record<number, string> | null = null;
  let overlayPrefix = '';
  let dxYearMap: Record<number, number> | undefined;
  if (timeView === 'daxian' && chart.daXians && daXianIndex < chart.daXians.length) {
    const dx = chart.daXians[daXianIndex];
    palaceOverlays = getPalaceOverlay(dx.palaceBranch);
    overlayPrefix = '限·';
    // 仅大限覆盖的10个宫位显示对应公历年份（按年支对应宫位，与流年逻辑一致）
    const startYear = chart.birthInfo.year + dx.startAge - 1;
    const map: Record<number, number> = {};
    for (let k = 0; k < 10; k++) {
      const y = startYear + k;
      map[getYearBranch(y)] = y;
    }
    dxYearMap = map;
  } else if (timeView === 'liunian') {
    palaceOverlays = getPalaceOverlay(getYearBranch(liunianYear));
    overlayPrefix = '年·';
  }

  return (
    <div className="w-full select-none">
      {/* 时间导航轴 */}
      <TimeNav
        chart={chart}
        view={timeView}
        liunianYear={liunianYear}
        daXianIndex={daXianIndex}
        onViewChange={setTimeView}
        onYearChange={setLiunianYear}
        onDaXianChange={setDaXianIndex}
      />

      {/* 命盘标题 */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-3"
      >
        <div className="text-[10px] tracking-[0.5em] uppercase mb-1" style={{ color: 'var(--t-faint)' }}>
          Zi Wei Dou Shu
        </div>
        <h2 className="text-sm tracking-[0.25em] font-medium" style={{ color: 'var(--t-gold)' }}>
          {chart.birthInfo.name ? `${chart.birthInfo.name} · ` : ''}紫微斗数命盘
        </h2>
      </motion.div>

      {/* 4x4 命盘网格（含 SVG 叠加层） */}
      <div
        className="grid rounded-xl overflow-hidden relative"
        style={{
          gridTemplateColumns: 'repeat(4, 1fr)',
          gridTemplateRows: 'repeat(4, auto)',
          gap: '1px',
          background: 'var(--bdr)',
          border: '1px solid var(--bdr)',
          boxShadow: '0 4px 32px rgba(0,0,0,0.15)',
        }}
      >
        {ANIMATION_ORDER.map((branch, i) => {
          const [row, col] = BRANCH_GRID_POS[branch];
          const palace = palaceMap[branch];
          if (!palace) return null;
          return (
            <div key={branch} style={{ gridRow: row, gridColumn: col, background: 'var(--t-bg)' }}>
              <PalaceCell
                palace={palace}
                shierShen={{
                  boshi: boshiShenName(chart.lunarInfo.yearStem, chart.birthInfo.gender, branch),
                  jiangQian: jiangQianShenName(shierShenAnchor, branch),
                  suiQian: suiQianShenName(shierShenAnchor, branch),
                }}
                onClick={() => handlePalaceClick(branch)}
                onStarClick={(star) => onStarSelect?.(star, palace)}
                isSelected={selectedBranch === branch}
                isSanFang={!!(sanFangSet?.has(branch) && selectedBranch !== branch)}
                delay={i * 0.04}
                overlayStarSiHua={Object.keys(overlayData).length > 0 ? overlayData : undefined}
                overlayLabel={overlayLabel}
                onSiHuaClick={(starName, siHua) => onSiHuaClick?.(starName, siHua, timeView)}
                overlayPalaceName={palaceOverlays ? overlayPrefix + palaceOverlays[branch] : undefined}
                dxYearMap={dxYearMap}
                liuMonthMap={timeView === 'liunian' ? liuMonthMap : undefined}
                highlightBranch={timeView === 'liunian' ? getYearBranch(liunianYear) : undefined}
                birthYear={chart.birthInfo.year}
              />
            </div>
          );
        })}

        {/* 中央信息区 */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
          className="flex flex-col items-center justify-center p-4 gap-3"
          style={{ gridRow: '2 / 4', gridColumn: '2 / 4', background: 'var(--t-bg)' }}
        >
          <div className="text-5xl select-none leading-none" style={{ color: 'var(--t-gold)', opacity: 0.12, filter: 'drop-shadow(0 0 12px rgba(180,120,30,0.15))' }}>
            ☯
          </div>

          <div className="text-center space-y-1">
            <div className="text-[9px] tracking-[0.3em] font-medium" style={{ color: 'var(--t-gold)' }}>紫微斗数</div>
            <div className="text-[10px] space-y-0.5" style={{ color: 'var(--t-faint)' }}>
              <div>命宫 <span style={{ color: 'var(--t-gold)', opacity: 0.7 }}>{BRANCHES[chart.mingGongBranch]}</span></div>
              <div>身宫 <span className="text-sky-500/70">{BRANCHES[chart.shenGongBranch]}</span></div>
              <div className="text-[9px]" style={{ color: 'var(--t-gold)', opacity: 0.75 }}>{chart.wuxingJuName}</div>
            </div>
          </div>

          {chart.daXians && daXianIndex < chart.daXians.length && (() => {
            const dx = chart.daXians[daXianIndex];
            return (
              <div className="border border-purple-500/30 rounded-lg px-3 py-1.5 text-center"
                style={{ background: 'rgba(147,51,234,0.06)' }}>
                <div className="text-[8px] text-purple-500/80 mb-0.5 tracking-wider">当前大限</div>
                <div className="text-[12px] text-purple-400 font-medium tabular-nums">{dx.startAge}–{dx.endAge}岁</div>
                <div className="text-[9px] text-purple-500/60">{dx.palaceName}</div>
              </div>
            );
          })()}

          <div className="text-[8px] text-center leading-relaxed font-mono" style={{ color: 'var(--t-faint)', opacity: 0.75 }}>
            {chart.lunarInfo.lunarYear}·{chart.lunarInfo.isLeapMonth ? '闰' : ''}
            {chart.lunarInfo.lunarMonth}·{chart.lunarInfo.lunarDay}
          </div>
        </motion.div>

        {/* ── 三方四正 SVG 连线（绝对定位在 grid 内部，受 overflow:hidden 裁切） ── */}
        <AnimatePresence>
          {sanFangBranches !== null && timeView === 'mingpan' && (
            <motion.div
              key={`sf-${selectedBranch}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="pointer-events-none"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 20,
              }}
            >
              <svg
                width="100%"
                height="100%"
                xmlns="http://www.w3.org/2000/svg"
                style={{ display: 'block' }}
              >
                {(() => {
                  // 三角形（三方）+ 一条直线（对宫）
                  const p0 = BRANCH_SVG_POS[sanFangBranches[0]]; // 本宫
                  const p1 = BRANCH_SVG_POS[sanFangBranches[1]]; // 对宫
                  const p2 = BRANCH_SVG_POS[sanFangBranches[2]]; // 三合1
                  const p3 = BRANCH_SVG_POS[sanFangBranches[3]]; // 三合2
                  const dash = "6,5";
                  const stroke = "rgba(37,99,235,0.55)";
                  const sw = "1.5";
                  return (
                    <>
                      {/* 对宫直线：本宫 ↔ 对宫（穿过中心） */}
                      <line
                        x1={`${p0[0]}%`} y1={`${p0[1]}%`}
                        x2={`${p1[0]}%`} y2={`${p1[1]}%`}
                        stroke={stroke} strokeWidth={sw}
                        strokeDasharray={dash} strokeLinecap="round"
                      />
                      {/* 三合三角形：本宫 → 三合1 → 三合2 → 本宫 */}
                      <line
                        x1={`${p0[0]}%`} y1={`${p0[1]}%`}
                        x2={`${p2[0]}%`} y2={`${p2[1]}%`}
                        stroke={stroke} strokeWidth={sw}
                        strokeDasharray={dash} strokeLinecap="round"
                      />
                      <line
                        x1={`${p2[0]}%`} y1={`${p2[1]}%`}
                        x2={`${p3[0]}%`} y2={`${p3[1]}%`}
                        stroke={stroke} strokeWidth={sw}
                        strokeDasharray={dash} strokeLinecap="round"
                      />
                      <line
                        x1={`${p3[0]}%`} y1={`${p3[1]}%`}
                        x2={`${p0[0]}%`} y2={`${p0[1]}%`}
                        stroke={stroke} strokeWidth={sw}
                        strokeDasharray={dash} strokeLinecap="round"
                      />
                      {/* 四个宫位中心标记点 */}
                      {[p0, p1, p2, p3].map((p, i) => (
                        <circle
                          key={i}
                          cx={`${p[0]}%`} cy={`${p[1]}%`}
                          r="3"
                          fill={i === 0 ? 'rgba(37,99,235,0.8)' : 'rgba(37,99,235,0.45)'}
                        />
                      ))}
                    </>
                  );
                })()}
              </svg>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ★ 自化箭头 SVG overlay（仅大限视图） */}
        {selfSihuaArrows.length > 0 && (
          <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 5 }}>
            <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
              <defs>
                {(['A','B','C','D'] as const).map(t => (
                  <marker key={t} id={`ss-a-${t}`} markerWidth="6" markerHeight="5" refX="5" refY="2.5"
                    orient="auto" markerUnits="userSpaceOnUse">
                    <polygon points="0 0, 6 2.5, 0 5" fill={SIA_COLORS[t]} />
                  </marker>
                ))}
              </defs>
              {selfSihuaArrows.map((arrow, idx) => {
                const p0 = BRANCH_SVG_POS[arrow.fromBranch];
                if (arrow.kind === '向心' && arrow.toBranch !== undefined) {
                  const p1 = BRANCH_SVG_POS[arrow.toBranch];
                  return (
                    <g key={idx}>
                      <line
                        x1={`${p0[0]}%`} y1={`${p0[1]}%`}
                        x2={`${p1[0]}%`} y2={`${p1[1]}%`}
                        stroke={SIA_COLORS[arrow.sihuaType]}
                        strokeWidth="1.5"
                        strokeDasharray="4,3"
                        markerEnd={`url(#ss-a-${arrow.sihuaType})`}
                      />
                      <text x={`${p1[0]}%`} y={`${p1[1] - 3}%`}
                        style={{ fontSize: '11px', fill: SIA_COLORS[arrow.sihuaType], fontWeight: 'bold' }}
                        textAnchor="middle" dominantBaseline="middle">{arrow.sihuaType}</text>
                    </g>
                  );
                } else if (arrow.kind === '离心') {
                  const bp = BRANCH_BORDER_POINTS[arrow.fromBranch];
                  if (bp) {
                    const isLPath = arrow.fromBranch in BRANCH_BEND_X;
                    if (isLPath) {
                      // L 形：从星辰中心→向右到右边界→90°拐向（子丑向下/午未向上）→外边框
                      const bendX = BRANCH_BEND_X[arrow.fromBranch];
                      const dir = BRANCH_BEND_DIR[arrow.fromBranch]; // 1=向下, -1=向上
                      const endY = dir === 1 ? 100 : 0;
                      // 多线错开：同分支多个离心箭头按序号偏移
                      const sibs = selfSihuaArrows.filter(a => a.fromBranch === arrow.fromBranch && a.kind === '离心');
                      const sibIdx = sibs.indexOf(arrow);
                      const offset = sibIdx * 3;
                      const bx = bendX + offset;
                      const lPath = `M${p0[0]}%,${p0[1]}% L${bx}%,${p0[1]}% L${bx}%,${endY}%`;
                      const labelY = endY === 100 ? endY - 3 : endY + 3;
                      return (
                        <g key={idx}>
                          <path
                            d={lPath}
                            fill="none"
                            stroke={SIA_COLORS[arrow.sihuaType]}
                            strokeWidth="1.5"
                            strokeDasharray="4,3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            markerEnd={`url(#ss-a-${arrow.sihuaType})`}
                          />
                          <text x={`${bx}%`} y={`${labelY}%`}
                            style={{ fontSize: '11px', fill: SIA_COLORS[arrow.sihuaType], fontWeight: 'bold' }}
                            textAnchor="middle" dominantBaseline="middle">{arrow.sihuaType}</text>
                        </g>
                      );
                    }
                    // 其他离心：直线到边框
                    return (
                      <g key={idx}>
                        <line
                          x1={`${p0[0]}%`} y1={`${p0[1]}%`}
                          x2={`${bp[0]}%`} y2={`${bp[1]}%`}
                          stroke={SIA_COLORS[arrow.sihuaType]}
                          strokeWidth="1.5"
                          strokeDasharray="4,3"
                          markerEnd={`url(#ss-a-${arrow.sihuaType})`}
                        />
                        <text x={`${bp[0]}%`} y={`${bp[1] + 3}%`}
                          style={{ fontSize: '11px', fill: SIA_COLORS[arrow.sihuaType], fontWeight: 'bold' }}
                          textAnchor="middle" dominantBaseline="middle">{arrow.sihuaType}</text>
                      </g>
                    );
                  }
                }
                return null;
              })}
            </svg>
          </div>
        )}
      </div>

      {/* 图例 */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="mt-3 flex items-center justify-center gap-2 text-[9px] flex-wrap"
      >
        {[
          { h: '化禄', c: 'text-emerald-500 border-emerald-500/30' },
          { h: '化权', c: 'text-blue-500 border-blue-500/30' },
          { h: '化科', c: 'text-yellow-500 border-yellow-500/30' },
          { h: '化忌', c: 'text-red-500 border-red-500/30' },
        ].map(({ h, c }) => (
          <span key={h} className={`border px-1.5 py-0.5 rounded-full font-medium ${c}`}>{h}</span>
        ))}
        <span className="px-1.5 py-0.5 rounded-full" style={{ color: 'var(--t-faint)', border: '1px solid var(--t-border)' }}>
          {timeView === 'mingpan' ? '点击宫位看三方四正' : '点击宫位查看详情'}
        </span>
      </motion.div>
    </div>
  );
}
