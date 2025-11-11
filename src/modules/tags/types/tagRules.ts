/**
 * 標籤規則類型定義
 * 允許使用者自訂自動標籤的條件
 */

/**
 * 條件類型
 */
export enum ConditionType {
  // 檔案類型
  FILE_TYPE = 'fileType',

  // EXIF 資訊
  HAS_LOCATION = 'hasLocation',
  HAS_CAMERA_INFO = 'hasCameraInfo',

  // 圖像分析
  BRIGHTNESS = 'brightness',
  GREEN_RATIO = 'greenRatio',
  BLUE_RATIO = 'blueRatio',
  RED_RATIO = 'redRatio',
  SKIN_RATIO = 'skinRatio',
  WHITE_RATIO = 'whiteRatio',
  DARK_RATIO = 'darkRatio',
  COLOR_VARIANCE = 'colorVariance',

  // 人臉偵測
  FACE_COUNT = 'faceCount',

  // 人物識別
  CONTAINS_PERSON = 'containsPerson', // 包含特定人物
  PERSON_COUNT = 'personCount', // 已識別人物的數量
}

/**
 * 比較運算子
 */
export enum Operator {
  EQUALS = 'equals',
  NOT_EQUALS = 'notEquals',
  GREATER_THAN = 'greaterThan',
  LESS_THAN = 'lessThan',
  GREATER_THAN_OR_EQUAL = 'greaterThanOrEqual',
  LESS_THAN_OR_EQUAL = 'lessThanOrEqual',
  CONTAINS = 'contains',
}

/**
 * 單一條件
 */
export interface RuleCondition {
  id: string;
  type: ConditionType;
  operator: Operator;
  value: string | number | boolean;
}

/**
 * 邏輯運算子
 */
export enum LogicOperator {
  AND = 'and',
  OR = 'or',
}

/**
 * 標籤規則
 */
export interface TagRule {
  id: string;
  name: string;
  tagName: string; // 符合條件時要套用的標籤名稱
  enabled: boolean;
  conditions: RuleCondition[];
  logicOperator: LogicOperator; // 條件之間的邏輯關係
  priority: number; // 優先級（數字越小越優先）
  createdAt: number;
  updatedAt: number;
}

/**
 * 條件類型的顯示資訊
 */
export interface ConditionTypeInfo {
  type: ConditionType;
  label: string;
  description: string;
  valueType: 'number' | 'boolean' | 'string';
  allowedOperators: Operator[];
  defaultValue: string | number | boolean;
  min?: number;
  max?: number;
  unit?: string;
}

/**
 * 所有條件類型的資訊
 */
export const CONDITION_TYPE_INFO: Record<ConditionType, ConditionTypeInfo> = {
  [ConditionType.FILE_TYPE]: {
    type: ConditionType.FILE_TYPE,
    label: '檔案類型',
    description: '圖片或影片',
    valueType: 'string',
    allowedOperators: [Operator.EQUALS, Operator.NOT_EQUALS],
    defaultValue: 'image',
  },
  [ConditionType.HAS_LOCATION]: {
    type: ConditionType.HAS_LOCATION,
    label: '包含位置資訊',
    description: 'EXIF 中是否有 GPS 位置',
    valueType: 'boolean',
    allowedOperators: [Operator.EQUALS],
    defaultValue: true,
  },
  [ConditionType.HAS_CAMERA_INFO]: {
    type: ConditionType.HAS_CAMERA_INFO,
    label: '包含相機資訊',
    description: 'EXIF 中是否有相機型號',
    valueType: 'boolean',
    allowedOperators: [Operator.EQUALS],
    defaultValue: true,
  },
  [ConditionType.BRIGHTNESS]: {
    type: ConditionType.BRIGHTNESS,
    label: '亮度',
    description: '圖片平均亮度',
    valueType: 'number',
    allowedOperators: [
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 128,
    min: 0,
    max: 255,
    unit: '',
  },
  [ConditionType.GREEN_RATIO]: {
    type: ConditionType.GREEN_RATIO,
    label: '綠色比例',
    description: '圖片中綠色像素的比例',
    valueType: 'number',
    allowedOperators: [
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 0.2,
    min: 0,
    max: 1,
    unit: '',
  },
  [ConditionType.BLUE_RATIO]: {
    type: ConditionType.BLUE_RATIO,
    label: '藍色比例',
    description: '圖片中藍色像素的比例',
    valueType: 'number',
    allowedOperators: [
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 0.2,
    min: 0,
    max: 1,
    unit: '',
  },
  [ConditionType.RED_RATIO]: {
    type: ConditionType.RED_RATIO,
    label: '紅色比例',
    description: '圖片中紅色像素的比例',
    valueType: 'number',
    allowedOperators: [
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 0.2,
    min: 0,
    max: 1,
    unit: '',
  },
  [ConditionType.SKIN_RATIO]: {
    type: ConditionType.SKIN_RATIO,
    label: '膚色比例',
    description: '圖片中膚色像素的比例',
    valueType: 'number',
    allowedOperators: [
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 0.1,
    min: 0,
    max: 1,
    unit: '',
  },
  [ConditionType.WHITE_RATIO]: {
    type: ConditionType.WHITE_RATIO,
    label: '白色比例',
    description: '圖片中白色像素的比例',
    valueType: 'number',
    allowedOperators: [
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 0.3,
    min: 0,
    max: 1,
    unit: '',
  },
  [ConditionType.DARK_RATIO]: {
    type: ConditionType.DARK_RATIO,
    label: '暗部比例',
    description: '圖片中暗色像素的比例',
    valueType: 'number',
    allowedOperators: [
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 0.3,
    min: 0,
    max: 1,
    unit: '',
  },
  [ConditionType.COLOR_VARIANCE]: {
    type: ConditionType.COLOR_VARIANCE,
    label: '色彩變異度',
    description: '圖片色彩的變化程度',
    valueType: 'number',
    allowedOperators: [
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 2000,
    min: 0,
    max: 10000,
    unit: '',
  },
  [ConditionType.FACE_COUNT]: {
    type: ConditionType.FACE_COUNT,
    label: '人臉數量',
    description: '圖片中偵測到的人臉數量',
    valueType: 'number',
    allowedOperators: [
      Operator.EQUALS,
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 1,
    min: 0,
    max: 100,
    unit: '個',
  },
  [ConditionType.CONTAINS_PERSON]: {
    type: ConditionType.CONTAINS_PERSON,
    label: '包含人物',
    description: '照片中包含指定的人物',
    valueType: 'string',
    allowedOperators: [Operator.EQUALS, Operator.NOT_EQUALS],
    defaultValue: '',
  },
  [ConditionType.PERSON_COUNT]: {
    type: ConditionType.PERSON_COUNT,
    label: '已識別人物數量',
    description: '照片中已識別的人物數量',
    valueType: 'number',
    allowedOperators: [
      Operator.EQUALS,
      Operator.GREATER_THAN,
      Operator.LESS_THAN,
      Operator.GREATER_THAN_OR_EQUAL,
      Operator.LESS_THAN_OR_EQUAL,
    ],
    defaultValue: 1,
    min: 0,
    max: 100,
    unit: '人',
  },
};

/**
 * 運算子的顯示資訊
 */
export const OPERATOR_LABELS: Record<Operator, string> = {
  [Operator.EQUALS]: '等於',
  [Operator.NOT_EQUALS]: '不等於',
  [Operator.GREATER_THAN]: '大於',
  [Operator.LESS_THAN]: '小於',
  [Operator.GREATER_THAN_OR_EQUAL]: '大於等於',
  [Operator.LESS_THAN_OR_EQUAL]: '小於等於',
  [Operator.CONTAINS]: '包含',
};

/**
 * 邏輯運算子的顯示資訊
 */
export const LOGIC_OPERATOR_LABELS: Record<LogicOperator, string> = {
  [LogicOperator.AND]: '且（所有條件都要滿足）',
  [LogicOperator.OR]: '或（任一條件滿足即可）',
};
