import type { ZiweiChart, Palace, Star, SiHua } from './types';
import { TOPIC_PALACE_NAME, TOPIC_LABEL } from './db-analysis';
import type { TopicKey } from './db-analysis';
import { detectPatterns, getMingGongSummary } from './patterns';

// ─── 星曜特质库 ───────────────────────────────────────────────
const STAR_TRAITS: Record<string, string> = {
  '紫微': '帝王星，主贵气、领导力、自尊心强，有统御全局之气',
  '天机': '智慧星，主谋略、机敏、善变，思虑周全但易多虑',
  '太阳': '博爱星，主光明、奉献、名声，利动不利静',
  '武曲': '财星，主刚毅、果断、务实，偏重物质与执行力',
  '天同': '福星，主温和、享乐、随和，抗压能力偏弱',
  '廉贞': '囚星，主波折、才艺、交际，性格刚烈多磨',
  '天府': '库星，主稳重、保守、蓄财，善守不善攻',
  '太阴': '富星，主内敛、细腻、阴柔，适合幕后与策划',
  '贪狼': '桃花星，主多才多艺、欲望强、社交广，变动性大',
  '巨门': '暗星，主口才、思辨、暗耗，易生口舌是非',
  '天相': '印星，主辅佐、公正、稳重，适合辅助型角色',
  '天梁': '荫星，主清高、医药、监察，有逢凶化吉之力',
  '七杀': '将星，主冲动、开创、竞争，一生多变动与突破',
  '破军': '耗星，主破坏、革新、消耗，先破后立',
};

const BRIGHTNESS_MOD: Record<string, string> = {
  '庙': '星气最旺，力量充沛，吉性更吉、凶性更凶',
  '旺': '星气旺盛，作用力较强',
  '得': '星气得力，作用力中等偏上',
  '利': '星气可用，作用力中等',
  '平': '星气平和，吉凶减半',
  '不': '星气衰弱，力量有限，吉性打折',
  '陷': '星气最弱，凶性加重、吉性大减',
};

const SIHUA_MOD: Record<string, string> = {
  '禄': '化禄主财利、享受、顺利，该星在此宫位带来顺遂机遇',
  '权': '化权主权力、竞争、主导，该星在此宫位赋予掌控力',
  '科': '化科主名声、文雅、贵人，该星在此宫位带来名声与助力',
  '忌': '化忌主亏损、纠缠、波折，该星在此宫位带来困扰与消耗',
};

// ─── 宫位主题映射 ─────────────────────────────────────────────
const PALACE_TOPIC_MAP: Record<string, string> = {
  '命宫': '整体命格与自我',
  '兄弟宫': '兄弟合伙与手足',
  '夫妻宫': '感情婚姻',
  '子女宫': '子女缘分与下属',
  '财帛宫': '财运收入',
  '疾厄宫': '健康状况',
  '迁移宫': '外出机遇与人际',
  '交友宫': '朋友圈与贵人',
  '官禄宫': '事业成就',
  '田宅宫': '不动产与家庭',
  '福德宫': '精神享受与福分',
  '父母宫': '父母长辈与文书',
};

// ─── 辅助函数 ────────────────────────────────────────────────
function starDesc(stars: Star[], count = 4): string {
  const majors = stars.filter(s => s.type === 'major');
  const minors = stars.filter(s => s.type !== 'major');
  const parts: string[] = [];
  for (const s of majors.slice(0, count)) {
    let d = s.name;
    if (s.brightness && s.brightness !== '平') d += `(${s.brightness})`;
    if (s.siHua) d += `化${s.siHua}`;
    parts.push(d);
  }
  if (minors.length > 0) {
    parts.push(minors.slice(0, 4).map(s => s.name).join('、'));
  }
  return parts.length > 0 ? parts.join('、') : '空宫';
}

function palaceInsight(p: Palace): string {
  const role = PALACE_TOPIC_MAP[p.name] || p.name;
  const stars = p.stars;
  const majors = stars.filter(s => s.type === 'major');
  let text = `${p.name}（${role}）：`;
  if (majors.length === 0) {
    text += '本宫无主星，借对宫星曜论断，格局受对宫牵制较大。';
  } else {
    const primary = majors[0];
    const trait = STAR_TRAITS[primary.name] || '特质待析';
    const bright = primary.brightness ? `，${primary.name}坐${primary.brightness}` : '';
    const siHua = stars.filter(s => s.siHua).map(s => `${s.name}化${s.siHua}`).join('、');
    text += `主星${primary.name}${bright}，${trait}。`;
    if (majors.length > 1) text += `与${majors[1].name}同宫，双星交互。`;
    if (siHua) text += `四化：${siHua}。`;
  }
  // 煞星检查
  const sha = stars.filter(s => ['擎羊','陀罗','火星','铃星','地空','地劫'].includes(s.name));
  if (sha.length > 0) text += `煞星${sha.map(s=>s.name).join('、')}入宫，增加波动。`;
  return text;
}

function siHuaInsight(chart: ZiweiChart): string {
  const parts: string[] = [];
  for (const p of chart.palaces) {
    for (const s of p.stars) {
      if (s.siHua) {
        const meaning = SIHUA_MOD[s.siHua] || '';
        parts.push(`${p.name}${s.name}化${s.siHua}——${meaning}`);
      }
    }
  }
  return parts.length > 0 ? parts.join('；') : '本盘无明显四化星。';
}

// ─── 主函数 ──────────────────────────────────────────────────
export function buildSystemPrompt(chart: ZiweiChart): string {
  const lines: string[] = [];
  lines.push('你是一位资深紫微斗数命理师，基于倪海厦紫微斗数体系进行解读。请结合以下命盘数据，给出专业、具体、有操作性的命理解读。');
  lines.push('');
  lines.push('【命盘基本信息】');
  lines.push(`性别：${chart.birth.gender === 'male' ? '男' : '女'}，${chart.birth.year}年${chart.birth.month}月${chart.birth.day}日，时辰地支第${chart.birth.hour + 1}位`);
  if (chart.mingZhu) lines.push(`命主星：${chart.mingZhu}`);
  if (chart.shenZhu) lines.push(`身主星：${chart.shenZhu}`);
  if (chart.yinYangGender) lines.push(`阴阳：${chart.yinYangGender}`);
  lines.push('');
  lines.push('【十二宫星曜分布】');
  for (const p of chart.palaces) {
    lines.push(palaceInsight(p));
  }
  lines.push('');
  lines.push('【四化飞星】');
  lines.push(siHuaInsight(chart));
  lines.push('');
  // 格局检测
  try {
    const summary = getMingGongSummary(chart);
    if (summary) lines.push('【命宫格局】' + summary);
  } catch { /* optional */ }
  return lines.join('\n');
}

export function generateInsight(chart: ZiweiChart, topic: TopicKey): string {
  const sysPrompt = buildSystemPrompt(chart);
  const topicLabel = TOPIC_LABEL[topic] || topic;
  const targetPalace = TOPIC_PALACE_NAME[topic];
  const target = chart.palaces.find(p => p.name === targetPalace);
  const parts: string[] = [
    `**【${topicLabel}总览】**`,
    `以下解读基于${chart.birth.year}年${chart.birth.gender === 'male' ? '男' : '女'}命盘，聚焦${topicLabel}领域。`,
    '',
    `**【核心宫位：${targetPalace || '命宫'}】**`,
    target ? palaceInsight(target) : '未找到对应宫位。',
    '',
    `**【四化影响】**`,
    siHuaInsight(chart),
    '',
    `**【综合建议】**`,
    `当前${chart.currentAge}岁，处于第${chart.currentDaXianIndex + 1}大限。结合${topicLabel}领域，建议关注：`,
  ];
  // Add palace-specific advice
  if (target) {
    const majors = target.stars.filter(s => s.type === 'major');
    if (majors.length > 0) {
      const primary = majors[0];
      const trait = STAR_TRAITS[primary.name] || '特质待析';
      parts.push(`- ${primary.name}坐${target.name}，${trait}`);
    }
  }
  parts.push(`- 注意四化忌星所在宫位，该领域易生波折`);
  parts.push(`- 大限宫位星曜与本命四化联动，决定十年运势方向`);
  return parts.join('\n');
}

export function getPalaceDetail(chart: ZiweiChart, palaceName: string): string {
  const target = chart.palaces.find(p => p.name === palaceName);
  if (!target) return `未找到${palaceName}。`;
  const parts: string[] = [
    `**【${palaceName}分析】**`,
    palaceInsight(target),
    '',
    `**【三方四正联动】**`,
  ];
  // 三方四正: 对宫(index+6), 三合(index+4, index+8)
  const idx = chart.palaces.indexOf(target);
  const opposite = chart.palaces[(idx + 6) % 12];
  const tri1 = chart.palaces[(idx + 4) % 12];
  const tri2 = chart.palaces[(idx + 8) % 12];
  parts.push(`对宫${opposite.name}：${starDesc(opposite.stars)}`);
  parts.push(`三合${tri1.name}：${starDesc(tri1.stars)}`);
  parts.push(`三合${tri2.name}：${starDesc(tri2.stars)}`);
  parts.push('');
  parts.push(`**【实际建议】**`);
  const majors = target.stars.filter(s => s.type === 'major');
  if (majors.length > 0) {
    const primary = majors[0];
    parts.push(`- ${primary.name}坐${palaceName}，${STAR_TRAITS[primary.name] || '综合论断'}`);
  }
  const jihu = chart.palaces.flatMap(p => p.stars.filter(s => s.siHua === '忌').map(s => `${p.name}${s.name}`));
  if (jihu.length > 0) parts.push(`- 化忌落于${jihu.join('、')}，相关领域宜守不宜攻`);
  return parts.join('\n');
}

export function getSiHuaDetail(chart: ZiweiChart, starName: string, siHua: string): string {
  const target = chart.palaces.find(p => p.stars.some(s => s.name === starName && s.siHua === siHua));
  const meaning = SIHUA_MOD[siHua] || '';
  const parts: string[] = [
    `**【${starName}化${siHua}分析】**`,
    `${starName}化${siHua}落于${target ? target.name : '未知宫位'}，${meaning}。`,
    '',
    `**【落宫影响】**`,
    target ? palaceInsight(target) : '星曜位置未匹配。',
    '',
    `**【实际建议】**`,
    `- ${starName}化${siHua}的核心影响集中在${target ? target.name : '相关宫位'}领域`,
    `- 可结合当前大限宫位星曜判断应期`,
  ];
  return parts.join('\n');
}
