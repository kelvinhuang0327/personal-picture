import { Tag } from './types';

/**
 * Core preset tags definition (10 items) - seeded only when tag DB is empty.
 * Colors chosen for visual distinction.
 */
export interface PresetTagDef {
  id: string;          // stable slug id
  name: string;        // display name (zh-TW)
  color: string;       // hex color
  category: string;    // meta category (not stored in Tag for now)
  description: string; // usage description
}

// User-customized preset list (replaces previous default set)
// Requested tags: 生日, 家人, 美食, 朋友, 風景, 文件, 影片, 夜景, Ryan, Kelvin, Phoung
// Added stable IDs for each; kept distinct colors for contrast.
export const PRESET_TAGS: PresetTagDef[] = [
  { id: 'birthday',  name: '生日',  color: '#EC407A', category: '活動/事件', description: '慶生派對、蛋糕合照' },
  { id: 'family',    name: '家人',  color: '#FF7043', category: '人物',    description: '家庭合照、親子、日常紀錄' },
  { id: 'food',      name: '美食',  color: '#EF5350', category: '主題/物品', description: '餐廳菜餚、自製料理' },
  { id: 'friends',   name: '朋友',  color: '#42A5F5', category: '人物',    description: '聚會、旅行、合影' },
  { id: 'landscape', name: '風景',  color: '#26A69A', category: '主題/內容', description: '自然景觀、山海城市' },
  { id: 'document',  name: '文件',  color: '#546E7A', category: '主題/物品', description: '紙本文件、掃描、票券' },
  { id: 'video',     name: '影片',  color: '#8D6E63', category: '媒體類型', description: '上傳的影片檔' },
  { id: 'night',     name: '夜景',  color: '#5C6BC0', category: '主題/內容', description: '夜晚/低光環境的照片' },
  { id: 'ryan',      name: 'Ryan',  color: '#7E57C2', category: '人物',    description: '人物：Ryan' },
  { id: 'kelvin',    name: 'Kelvin',color: '#29B6F6', category: '人物',    description: '人物：Kelvin' },
  { id: 'phoung',    name: 'Phoung',color: '#AB47BC', category: '人物',    description: '人物：Phoung' },
];

/**
 * Convert PresetTagDef -> Tag (runtime shape).
 */
export function toTag(def: PresetTagDef): Tag {
  return {
    id: def.id,
    name: def.name,
    color: def.color,
    createdAt: Date.now(),
    photoCount: 0,
    builtin: true,
  };
}
