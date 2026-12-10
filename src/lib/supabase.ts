import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
// Use legacy anon JWT key so Edge Function JWT verification works seamlessly even before anon auth session completes
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const supabase = createClient(supabaseUrl, supabaseKey);

export interface AnalyzedItem {
  name: string;
  price_usd: number;
  protein_g: number;
  calories: number;
  category: string;
  flavor_profile: string;
  note: string;
  protein_per_dollar: number;
  protein_per_100kcal: number;
}

export interface GroupPick {
  item_name: string;
  role: string;
  why: string;
}

export interface GroupCombo {
  title: string;
  summary: string;
  picks: GroupPick[];
}

export interface MenuAnalysisResult {
  restaurant_name: string;
  winner: AnalyzedItem;
  rip_off: AnalyzedItem & { roast: string };
  items: AnalyzedItem[];
  group_combo: GroupCombo | null;
  leaderboard_row: ScannedMenuRow | null;
}

export interface FoodAnalysisResult {
  mode: "food";
  dish_name: string;
  restaurant_guess: string;
  estimated_price_usd: number;
  protein_g: number;
  calories: number;
  protein_per_dollar: number;
  protein_per_100kcal: number;
  verdict: string;
  components: { name: string; protein_g: number; calories: number }[];
  sweet_finish: { name: string; calories: number; sugar_g: number; why: string } | null;
  leaderboard_row: ScannedMenuRow | null;
}

export interface ScannedMenuRow {
  id: string;
  created_at: string;
  restaurant_name: string;
  best_item: string;
  protein_g: number;
  price_usd: number;
  protein_per_dollar: number;
  rip_off_item: string | null;
  rip_off_roast: string | null;
  image_url: string | null;
}
