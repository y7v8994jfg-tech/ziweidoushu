'use client';
import { motion } from 'framer-motion';
import type { Palace, Star } from '@/lib/ziwei/types';
import { STEMS, BRANCHES } from '@/lib/ziwei/constants';
import clsx from 'clsx';

interface ShierShenDisplay {
  boshi: string;
  jiangQian: string;
  suiQian: string;
}

interface PalaceCellProps {
  palace: Palace;
  shierShen?: ShierShenDisplay;
  onClick?: () => void;
  onStarClick?: (star: Star) => void;
  isSelected?: boolean;
  isSanFang?: boolean;
  delay?: number;
  /** 叠加四化：星名 → 四化类型（'禄'/'权'/'科'/'忌'） */
  overlayStarSiHua?: Record<string, string>;
  /** 叠加标签：'年'（流年）或 '限'（大限） */
  overlayLabel?: string;
  /** 点击叠加四化 badge 回调 */
  onSiHuaClick?: (starName: string, siHua: string) => void;
  /** 叠加宫名：大限/流年的十二宫名（如 '限·命'、'年·兄'） */
  overlayPalaceName?: string;
  /** 出生年份（公历），用于将大限虚岁转换为公历年份 */
  birthYear?: number;
  /** 大限覆盖的10个宫位→对应公历年份的映射，仅在大限视图中传 */
  dxYearMap?: Record<number, number>;
  /** 流年视图：宫位支索引→流月月份(1-12)的映射 */
  liuMonthMap?: Record<number, number>;
  /** 高亮宫位支索引（传入时覆盖 palace.isCurrentDaXian 的高亮效果） */
  highlightBranch?: number;
}

const SIHUA_STYLES: Record<string, string> = {
  '禄': 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
  '权': 'text-purple-400 bg-purple-500/10 border-purple-500/30',
  '科': 'text-blue-400 bg-blue-500/10 border-blue-500/30',
  '忌': 'text-red-400 bg-red-500/10 border-red-500/30',
};

/** 生年四化显示映射：禄→A, 权→B, 科→C, 忌→D */
const BIRTH_SI_HUA_LABEL: Record<string, string> = {
  '禄': 'A', '权': 'B', '科': 'C', '忌': 'D',
};

/** 流月农历名称映射：1→正月, 2→二月 ... 11→冬月, 12→腊月 */
const LUNAR_MONTH_NAMES = ['','正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];

/** 选中宫位时，星名文字背景色（四化飞星） */
const SIHUA_STAR_BG: Record<string, string> = {
  '禄': 'bg-emerald-500/25 text-emerald-200 rounded px-1',
  '权': 'bg-purple-500/25 text-purple-200 rounded px-1',
  '科': 'bg-blue-500/25 text-blue-200 rounded px-1',
  '忌': 'bg-red-500/25 text-red-200 rounded px-1',
};

/** 生成星名 span 的 className（含四化背景高亮） */
function starCls(baseCls: string, siHua: string | undefined, showBg: boolean): string {
  if (siHua && showBg) {
    return clsx(baseCls, SIHUA_STAR_BG[siHua] || '');
  }
  return baseCls;
}

const SiHuaBadge = ({
  siHua,
  overlay,
  label,
  displayLabel,
  onClick,
}: {
  siHua: string;
  overlay?: boolean;
  label?: string;
  displayLabel?: string;
  onClick?: (e: React.MouseEvent) => void;
}) => {
  return (
    <span
      className={clsx(
        'inline-flex items-center text-[8px] px-1 rounded-full border leading-none py-px font-bold ml-1 flex-shrink-0',
        SIHUA_STYLES[siHua],
        overlay && 'border-dashed opacity-80',
        onClick && 'cursor-pointer hover:opacity-100',
      )}
      onClick={onClick}
    >
      {overlay && label && <span className="mr-px opacity-70">{label}</span>}
      {displayLabel ?? siHua}
    </span>
  );
};

export default function PalaceCell({
  palace, onClick, onStarClick, isSelected, isSanFang, delay = 0,
  overlayStarSiHua, overlayLabel, onSiHuaClick, shierShen, overlayPalaceName,
  birthYear, dxYearMap, liuMonthMap, highlightBranch,
}: PalaceCellProps) {
  const { branch, stem, name, stars, daXianAge, isMingGong, isShenGong } = palace;
  // 高亮逻辑：highlightBranch 传入时覆盖 palace.isCurrentDaXian
  const isCurrentDx = highlightBranch !== undefined
    ? (branch === highlightBranch)
    : palace.isCurrentDaXian;
  const ganzhi = `${STEMS[stem]}${BRANCHES[branch]}`;

  const majorStars = stars.filter(s => s.type === 'major');
  const luckyStars = stars.filter(s => s.type === 'lucky');
  const shaStars = stars.filter(s => s.type === 'sha');
  const minorStars = stars.filter(s => s.type === 'minor');
  // 四化背景色：选中宫、三方四正、或有飞星四化落入的宫位 都显示背景色
  const hasOverlay = stars.some(s => overlayStarSiHua?.[s.name]);
  const showBg = isSelected || isSanFang || hasOverlay;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, delay, ease: 'easeOut' }}
      onClick={onClick}
      className="relative flex flex-col p-1.5 cursor-pointer transition-all duration-200 h-full"
      style={{
        minHeight: '90px',
        border: '1px solid var(--bdr)',
        background: isCurrentDx
          ? 'rgba(147,51,234,0.08)'
          : isSelected
          ? 'rgba(37,99,235,0.18)'
          : isSanFang
          ? 'rgba(37,99,235,0.09)'
          : isMingGong
          ? 'rgba(212,168,67,0.04)'
          : 'transparent',
        boxShadow: isCurrentDx
          ? 'inset 3px 0 0 rgba(147,51,234,0.5)'
          : isSelected
          ? 'inset 0 0 0 1.5px rgba(37,99,235,0.7)'
          : isSanFang
          ? 'inset 0 0 0 1px rgba(37,99,235,0.4)'
          : 'none',
      }}
    >
      {/* 大限年龄 + 公历年份 */}
      {daXianAge && (
        <div className={clsx(
          'absolute top-1 right-1 text-[9px] font-mono tabular-nums text-right',
          isCurrentDx ? 'text-purple-400' : ''
        )}
          style={!isCurrentDx ? { color: 'var(--t-faint)', opacity: 0.75 } : undefined}
        >
          <div>{daXianAge[0]}–{daXianAge[1]}岁</div>
        </div>
      )}

      {/* 宫名行 */}
      <div className="flex items-center gap-1 mb-0.5 pr-8">
        <span className={clsx('text-[10px] font-medium tracking-wide',
          isMingGong ? 'text-amber-500' : isShenGong ? 'text-sky-500' : ''
        )}
          style={!isMingGong && !isShenGong ? { color: 'var(--t-faint)' } : undefined}
        >
          {name}
        </span>
        {isMingGong && (
          <span className="text-[7px] text-amber-500/80 border border-amber-500/30 px-0.5 rounded leading-tight">命</span>
        )}
        {isShenGong && (
          <span className="text-[7px] text-sky-500/80 border border-sky-500/30 px-0.5 rounded leading-tight">身</span>
        )}
      </div>

      {/* 干支 */}
      <div className="text-[9px] font-mono mb-1" style={{ color: 'var(--t-faint)', opacity: 0.75 }}>{ganzhi}</div>

      {/* 主星 */}
      <div className="flex flex-col gap-0.5 flex-1">
        {majorStars.length === 0 && (
          <span className="text-[10px] italic" style={{ color: 'var(--t-faint)', opacity: 0.6 }}>空宫</span>
        )}
        {majorStars.map((star) => {
          const overlaySiHua = overlayStarSiHua?.[star.name];
          return (
            <div
              key={star.name}
              className="flex items-center"
              onClick={e => { e.stopPropagation(); onStarClick?.(star); }}
            >
              <span className={clsx(
                'text-[13px] leading-tight font-bold tracking-tight cursor-pointer hover:brightness-125 transition-all',
                overlaySiHua
                  ? SIHUA_STAR_BG[overlaySiHua]
                  : star.siHua && showBg
                    ? SIHUA_STAR_BG[star.siHua]
                    : (star.brightness === 'bright' ? 'text-amber-300' : star.brightness === 'dim' ? 'text-amber-700/80' : 'text-amber-500'),
              )}>
                {star.name}
              </span>
              {star.siHua && <SiHuaBadge siHua={star.siHua} displayLabel={BIRTH_SI_HUA_LABEL[star.siHua]} />}
              {overlaySiHua && (
                <SiHuaBadge
                  siHua={overlaySiHua}
                  overlay
                  label={overlayLabel}
                  onClick={e => {
                    e.stopPropagation();
                    onSiHuaClick?.(star.name, overlaySiHua);
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* 吉星 */}
      {luckyStars.length > 0 && (
        <div className="flex flex-wrap gap-x-1 mt-0.5">
          {luckyStars.map(s => {
            const overlaySiHua = overlayStarSiHua?.[s.name];
            return (
              <span key={s.name} className={clsx(
                'inline-flex items-center text-[9px] leading-tight',
                overlaySiHua
                  ? SIHUA_STAR_BG[overlaySiHua]
                  : s.siHua && showBg ? SIHUA_STAR_BG[s.siHua] : 'text-sky-500/70',
              )}>
                {s.name}
                {s.siHua && <SiHuaBadge siHua={s.siHua} displayLabel={BIRTH_SI_HUA_LABEL[s.siHua]} />}
                {overlaySiHua && (
                  <SiHuaBadge
                    siHua={overlaySiHua}
                    overlay
                    label={overlayLabel}
                    onClick={e => {
                      e.stopPropagation();
                      onSiHuaClick?.(s.name, overlaySiHua);
                    }}
                  />
                )}
              </span>
            );
          })}
        </div>
      )}

      {/* 煞星 */}
      {shaStars.length > 0 && (
        <div className="flex flex-wrap gap-x-1">
          {shaStars.map(s => {
            const ovl = overlayStarSiHua?.[s.name];
            return (
              <span key={s.name} className={clsx(
                'text-[9px] leading-tight',
                ovl
                  ? SIHUA_STAR_BG[ovl]
                  : s.siHua && showBg ? SIHUA_STAR_BG[s.siHua] : 'text-red-500/60',
              )}>
                {s.name}{ovl ? <SiHuaBadge siHua={ovl} overlay label={overlayLabel} /> : s.siHua && <SiHuaBadge siHua={s.siHua} displayLabel={BIRTH_SI_HUA_LABEL[s.siHua]} />}
              </span>
            );
          })}
        </div>
      )}

      {/* 杂曜 */}
      {minorStars.length > 0 && (
        <div className="flex flex-wrap gap-x-1">
          {minorStars.map(s => {
            const ovl = overlayStarSiHua?.[s.name];
            return (
              <span key={s.name} className={clsx(
                'text-[9px] leading-tight',
                ovl
                  ? SIHUA_STAR_BG[ovl]
                  : s.siHua && showBg ? SIHUA_STAR_BG[s.siHua] : '',
              )} style={!ovl && !(s.siHua && showBg) ? { color: 'var(--t-faint)', opacity: 0.75 } : undefined}>
                {s.name}{s.brightnessRaw ? `[${s.brightnessRaw}]` : ''}{ovl ? <SiHuaBadge siHua={ovl} overlay label={overlayLabel} /> : s.siHua && <SiHuaBadge siHua={s.siHua} displayLabel={BIRTH_SI_HUA_LABEL[s.siHua]} />}
              </span>
            );
          })}
        </div>
      )}

      {/* 宫底左下角竖排：博士、将前、岁前；三组数据均由 ChartBoard 按当前视图计算。 */}
      {shierShen && (
        <div
          className="flex flex-col items-start mt-1 pt-0.5 text-[8px] leading-tight"
          style={{ borderTop: '1px dashed var(--t-border)', color: 'var(--t-faint)' }}
        >
          <span data-shier-shen="boshi" className="text-violet-500/70">{shierShen.boshi}</span>
          <span data-shier-shen="jiangQian">{shierShen.jiangQian}</span>
          <span data-shier-shen="suiQian">{shierShen.suiQian}</span>
        </div>
      )}

      {/* 叠加宫名 + 大限年份标注（仅大限覆盖的10宫显示） */}
      {(overlayPalaceName || dxYearMap?.[branch] !== undefined || liuMonthMap) && (
        <div className="mt-0.5 pt-0.5 flex items-center gap-1" style={{ borderTop: '1px dotted var(--t-border)' }}>
          {overlayPalaceName && (
            <span className="text-[8px] px-1 rounded" style={{
              color: 'var(--t-gold)',
              background: 'rgba(212,168,67,0.08)',
              border: '1px solid rgba(212,168,67,0.2)',
            }}>
              {overlayPalaceName}
            </span>
          )}
          {dxYearMap?.[branch] !== undefined && (
            <span className="text-[8px] px-1 rounded font-mono" style={{
              color: isCurrentDx ? '#c084fc' : '#9089a7',
              background: isCurrentDx ? 'rgba(147,51,234,0.10)' : 'rgba(147,51,234,0.05)',
              border: `1px solid ${isCurrentDx ? 'rgba(147,51,234,0.3)' : 'rgba(147,51,234,0.15)'}`,
            }}>
              {dxYearMap![branch]}{birthYear ? ` ${dxYearMap![branch] - birthYear + 1}岁` : ''}
            </span>
          )}
          {liuMonthMap && liuMonthMap[branch] !== undefined && (
            <span className="text-[8px] px-1 rounded" style={{
              color: '#38bdf8',
              background: 'rgba(56,189,248,0.08)',
              border: '1px solid rgba(56,189,248,0.2)',
            }}>
              {LUNAR_MONTH_NAMES[liuMonthMap[branch]]}
            </span>
          )}
        </div>
      )}

    </motion.div>
  );
}
