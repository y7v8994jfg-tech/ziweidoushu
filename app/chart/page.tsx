'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import BirthForm from '@/components/BirthForm';
import ChartBoard from '@/components/ChartBoard';
import InsightPanel from '@/components/InsightPanel';
import { generateChart } from '@/lib/ziwei/algorithm';
import type { BirthInfo, ZiweiChart, Palace } from '@/lib/ziwei/types';

/**
 * 命盘页 — 紫微斗数排盘 + AI 解读
 *
 * 输入出生年月日时，排盘引擎即时生成完整紫微命盘 + 本地知识库 AI 解读。
 * 支持本命 / 大限 / 流年切换。
 */
export default function ChartPage() {
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [selectedPalace, setSelectedPalace] = useState<Palace | null>(null);

  // ── 未起盘：展示出生信息表单 ──
  if (!chart) {
    return (
      <main className="mx-auto flex flex-col justify-center px-4 py-8 sm:px-6 md:px-8 lg:py-16" style={{ maxWidth: 680, minHeight: '100dvh' }}>
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          className="text-2xl sm:text-3xl font-bold text-center mb-2"
          style={{ color: 'var(--tx-0)' }}>
          紫微斗数排盘
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="text-sm text-center mb-8" style={{ color: 'var(--tx-2)' }}>
          输入出生年月日时，即时生成专属命盘与 AI 解读
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
          <BirthForm onSubmit={(info: BirthInfo) => setChart(generateChart(info))} />
        </motion.div>
      </main>
    );
  }

  // ── 已起盘：命盘 + 解读 ──
  return (
    <main className="mx-auto px-3 py-4 sm:px-4 md:px-6 lg:py-8" style={{ maxWidth: 1280 }}>
      <div className="sticky top-0 z-30 backdrop-blur-md" style={{ background: 'color-mix(in srgb, var(--t-bg, var(--bg-0)) 90%, transparent)' }}>
        <motion.button
          type="button"
          initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
          onClick={() => { setChart(null); setSelectedPalace(null); window.scrollTo(0, 0); }}
          className="text-sm font-medium px-4 py-3 sm:py-2 rounded-xl cursor-pointer transition-all duration-200 active:scale-95 w-full sm:w-auto flex items-center justify-center sm:justify-start gap-1.5"
          style={{
            color: 'var(--ac, var(--tx-0))',
            minHeight: 44,
          }}
        >
          <span className="text-base leading-none">←</span>
          <span>重新起盘</span>
        </motion.button>
      </div>

      <div
        className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] gap-4 lg:gap-6"
        style={{ marginTop: 12, alignItems: 'start', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <ChartBoard chart={chart} onPalaceSelect={setSelectedPalace} />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
          <InsightPanel chart={chart} selectedPalace={selectedPalace} />
        </motion.div>
      </div>
    </main>
  );
}
