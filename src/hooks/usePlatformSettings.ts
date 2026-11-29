import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/src/integrations/supabase/client';
import type { Json } from '@/src/integrations/supabase/types';

export type GameSettings = { easy_time: number; medium_time: number; hard_time: number; points_multiplier: number };
export type ToolboxSettings = { calculator: boolean; spellcheck: boolean; dictation: boolean; tts: boolean; recorder: boolean };

export const DEFAULT_GAME_SETTINGS: GameSettings = { easy_time: 120, medium_time: 90, hard_time: 60, points_multiplier: 1 };
export const DEFAULT_TOOLBOX_SETTINGS: ToolboxSettings = { calculator: true, spellcheck: true, dictation: true, tts: true, recorder: true };

export function usePlatformSettings() {
  return useQuery({
    queryKey: ['platform-settings'],
    queryFn: async () => {
      const { data, error } = await supabase.from('platform_settings').select('*');
      if (error) throw error;
      const map: Record<string, Json> = {};
      data?.forEach((s) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 60000,
  });
}

export function useGameSettings(): GameSettings {
  const { data } = usePlatformSettings();
  return { ...DEFAULT_GAME_SETTINGS, ...((data?.game_settings ?? {}) as Partial<GameSettings>) };
}

export function useToolboxSettings(): ToolboxSettings {
  const { data } = usePlatformSettings();
  return { ...DEFAULT_TOOLBOX_SETTINGS, ...((data?.toolbox_settings ?? {}) as Partial<ToolboxSettings>) };
}
