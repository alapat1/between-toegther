// Real prompt banks now live in Supabase (`public.prompts`, 1304 rows: 79 WYR
// pairs + 1225 TOD truth/dare entries across casual/playful/romantic/unfiltered
// themes and easy/fun/wild/spicy tiers). This replaces the small hardcoded
// starter set in data/prompts.js — per roadmap.md's architecture note that
// content changes shouldn't require a deploy.
import { sb } from './supabase.js';

export const TOD_THEMES = [
  { id: 'casual', name: 'Casual', desc: 'light, fun, nothing too deep' },
  { id: 'playful', name: 'Playful', desc: 'more energy, more laughs' },
  { id: 'romantic', name: 'Romantic', desc: 'intimate, tender' },
  { id: 'unfiltered', name: 'Unfiltered', desc: 'all the way in' }
];

/**
 * Fetch `count` random WYR pairs from Supabase. Returns [{a, b}, ...].
 * WYR rows have theme/tier/type = null (they're not tiered like TOD).
 */
export async function fetchWyrPrompts(count) {
  const { data, error } = await sb
    .from('prompts')
    .select('id, option_a, option_b')
    .eq('game', 'wyr');
  if (error || !data || !data.length) return [];
  const shuffled = [...data].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((r) => [r.option_a, r.option_b]);
}
