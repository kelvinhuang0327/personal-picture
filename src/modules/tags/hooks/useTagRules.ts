/**
 * Tag Rules Hooks
 * React hooks for managing tag rules
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tagRuleStorage } from '../services/tagRuleStorage';
import { TagRule } from '../types/tagRules';

/**
 * 取得所有標籤規則
 */
export function useTagRules() {
  return useQuery({
    queryKey: ['tagRules'],
    queryFn: async () => {
      await tagRuleStorage.initialize();
      return tagRuleStorage.getAllRules();
    },
  });
}

/**
 * 取得啟用的標籤規則
 */
export function useEnabledTagRules() {
  return useQuery({
    queryKey: ['tagRules', 'enabled'],
    queryFn: async () => {
      await tagRuleStorage.initialize();
      return tagRuleStorage.getEnabledRules();
    },
  });
}

/**
 * 取得單一規則
 */
export function useTagRule(id: string) {
  return useQuery({
    queryKey: ['tagRule', id],
    queryFn: async () => {
      await tagRuleStorage.initialize();
      return tagRuleStorage.getRuleById(id);
    },
    enabled: !!id,
  });
}

/**
 * 建立標籤規則
 */
export function useCreateTagRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (rule: Omit<TagRule, 'id' | 'createdAt' | 'updatedAt'>) => {
      await tagRuleStorage.initialize();
      return tagRuleStorage.createRule(rule);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tagRules'] });
    },
  });
}

/**
 * 更新標籤規則
 */
export function useUpdateTagRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<Omit<TagRule, 'id' | 'createdAt'>>;
    }) => {
      await tagRuleStorage.initialize();
      return tagRuleStorage.updateRule(id, updates);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tagRules'] });
      queryClient.invalidateQueries({ queryKey: ['tagRule', variables.id] });
    },
  });
}

/**
 * 刪除標籤規則
 */
export function useDeleteTagRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await tagRuleStorage.initialize();
      return tagRuleStorage.deleteRule(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tagRules'] });
    },
  });
}

/**
 * 切換規則啟用狀態
 */
export function useToggleTagRuleEnabled() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await tagRuleStorage.initialize();
      return tagRuleStorage.toggleRuleEnabled(id);
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['tagRules'] });
      queryClient.invalidateQueries({ queryKey: ['tagRule', id] });
    },
  });
}

/**
 * 重新排序規則
 */
export function useReorderTagRules() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ruleIds: string[]) => {
      await tagRuleStorage.initialize();
      return tagRuleStorage.reorderRules(ruleIds);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tagRules'] });
    },
  });
}
