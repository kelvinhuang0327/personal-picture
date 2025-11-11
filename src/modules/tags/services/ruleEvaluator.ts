/**
 * Rule Evaluator
 * 評估照片是否符合標籤規則
 */

import { PhotoRecord } from '@/modules/storage/indexeddb/schema';
import {
  TagRule,
  RuleCondition,
  ConditionType,
  Operator,
  LogicOperator,
} from '../types/tagRules';

/**
 * 圖像分析結果（從 autoTagService 抽取出來）
 */
export interface ImageAnalysisResult {
  avgBrightness: number;
  greenRatio: number;
  blueRatio: number;
  redRatio: number;
  skinRatio: number;
  whiteRatio: number;
  darkRatio: number;
  colorVariance: number;
  faceCount: number;
  /** 照片中已識別的人物名稱列表 */
  identifiedPeople: string[];
}

/**
 * 評估單一條件
 */
function evaluateCondition(
  condition: RuleCondition,
  photo: PhotoRecord,
  analysis: ImageAnalysisResult | null
): boolean {
  const { type, operator, value } = condition;

  switch (type) {
    case ConditionType.FILE_TYPE: {
      const actualType = photo.mimeType.startsWith('video/') ? 'video' : 'image';
      return compareValues(actualType, operator, value as string);
    }

    case ConditionType.HAS_LOCATION: {
      const hasLocation = !!photo.exif?.location;
      return compareValues(hasLocation, operator, value as boolean);
    }

    case ConditionType.HAS_CAMERA_INFO: {
      const hasCameraInfo = !!(photo.exif?.cameraMake || photo.exif?.cameraModel);
      return compareValues(hasCameraInfo, operator, value as boolean);
    }

    // 以下需要圖像分析結果
    case ConditionType.BRIGHTNESS:
      if (!analysis) return false;
      return compareValues(analysis.avgBrightness, operator, value as number);

    case ConditionType.GREEN_RATIO:
      if (!analysis) return false;
      return compareValues(analysis.greenRatio, operator, value as number);

    case ConditionType.BLUE_RATIO:
      if (!analysis) return false;
      return compareValues(analysis.blueRatio, operator, value as number);

    case ConditionType.RED_RATIO:
      if (!analysis) return false;
      return compareValues(analysis.redRatio, operator, value as number);

    case ConditionType.SKIN_RATIO:
      if (!analysis) return false;
      return compareValues(analysis.skinRatio, operator, value as number);

    case ConditionType.WHITE_RATIO:
      if (!analysis) return false;
      return compareValues(analysis.whiteRatio, operator, value as number);

    case ConditionType.DARK_RATIO:
      if (!analysis) return false;
      return compareValues(analysis.darkRatio, operator, value as number);

    case ConditionType.COLOR_VARIANCE:
      if (!analysis) return false;
      return compareValues(analysis.colorVariance, operator, value as number);

    case ConditionType.FACE_COUNT:
      if (!analysis) return false;
      return compareValues(analysis.faceCount, operator, value as number);

    case ConditionType.CONTAINS_PERSON: {
      if (!analysis) return false;
      const personName = value as string;
      const hasPerson = analysis.identifiedPeople.includes(personName);
      return compareValues(hasPerson, operator, true);
    }

    case ConditionType.PERSON_COUNT:
      if (!analysis) return false;
      return compareValues(analysis.identifiedPeople.length, operator, value as number);

    default:
      console.warn(`[RuleEvaluator] Unknown condition type: ${type}`);
      return false;
  }
}

/**
 * 比較兩個值
 */
function compareValues(
  actual: string | number | boolean,
  operator: Operator,
  expected: string | number | boolean
): boolean {
  switch (operator) {
    case Operator.EQUALS:
      return actual === expected;

    case Operator.NOT_EQUALS:
      return actual !== expected;

    case Operator.GREATER_THAN:
      return (actual as number) > (expected as number);

    case Operator.LESS_THAN:
      return (actual as number) < (expected as number);

    case Operator.GREATER_THAN_OR_EQUAL:
      return (actual as number) >= (expected as number);

    case Operator.LESS_THAN_OR_EQUAL:
      return (actual as number) <= (expected as number);

    case Operator.CONTAINS:
      return String(actual).includes(String(expected));

    default:
      console.warn(`[RuleEvaluator] Unknown operator: ${operator}`);
      return false;
  }
}

/**
 * 評估規則是否匹配
 */
export function evaluateRule(
  rule: TagRule,
  photo: PhotoRecord,
  analysis: ImageAnalysisResult | null
): boolean {
  if (!rule.enabled) return false;
  if (rule.conditions.length === 0) return false;

  const results = rule.conditions.map((condition) =>
    evaluateCondition(condition, photo, analysis)
  );

  // 根據邏輯運算子組合結果
  if (rule.logicOperator === LogicOperator.AND) {
    return results.every((r) => r === true);
  } else if (rule.logicOperator === LogicOperator.OR) {
    return results.some((r) => r === true);
  }

  return false;
}

/**
 * 評估所有規則，返回符合的標籤名稱
 */
export function evaluateRules(
  rules: TagRule[],
  photo: PhotoRecord,
  analysis: ImageAnalysisResult | null
): string[] {
  const matchedTags: string[] = [];

  for (const rule of rules) {
    if (evaluateRule(rule, photo, analysis)) {
      matchedTags.push(rule.tagName);
    }
  }

  return Array.from(new Set(matchedTags)); // 去重
}
