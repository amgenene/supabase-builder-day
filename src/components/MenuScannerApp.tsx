"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Flame,
  Loader2,
  Radio,
  Sparkles,
  Trophy,
  Upload,
  Users,
  AlertTriangle,
  UtensilsCrossed,
  FileText,
} from "lucide-react";
import {
  supabase,
  type AnalyzedItem,
  type FoodAnalysisResult,
  type MenuAnalysisResult,
  type ScannedMenuRow,
} from "@/lib/supabase";

type WorkflowTab = "menu" | "food";
type SortMode = "budget" | "cutting" | "bulking";
type LeaderboardTab = "top" | "recent";

const NYC_PRESETS = [
  { id: "cava", label: "Cava", sub: "Nolita · Bowls" },
  { id: "chipotle", label: "Chipotle", sub: "Midtown · Bowls" },
  { id: "sweetgreen", label: "Sweetgreen", sub: "Flatiron · Plates" },
  { id: "nyc-deli", label: "NYC Deli", sub: "Corner Bodega" },
] as const;

const FEATURED_CAVA_EXAMPLE: MenuAnalysisResult = {
  restaurant_name: "CAVA (Nolita · 50 Spring St, NYC)",
  winner: {
    name: "Chicken + Rice Bowl",
    price_usd: 12.95,
    protein_g: 46,
    calories: 700,
    category: "Bowl",
    flavor_profile: "Grilled, herby, tangy",
    note: "Best value on the Nolita board: $12.95 with grilled chicken, hummus, tzatziki, feta & brown rice.",
    protein_per_dollar: 3.55,
    protein_per_100kcal: 6.6,
  },
  rip_off: {
    name: "Greek Salad (No Protein Add-On)",
    price_usd: 12.95,
    protein_g: 15,
    calories: 580,
    category: "Salad",
    flavor_profile: "Briny, crisp",
    note: "Same $12.95 price as Chicken + Rice, with less than a third of the protein.",
    protein_per_dollar: 1.16,
    protein_per_100kcal: 2.6,
    roast: "$12.95 for 15g of feta-and-lettuce protein — paying $0.86/g to stay hungry in SoHo.",
  },
  items: [
    {
      name: "Chicken + Rice Bowl",
      price_usd: 12.95,
      protein_g: 46,
      calories: 700,
      category: "Bowl",
      flavor_profile: "Grilled, herby, tangy",
      note: "Grilled chicken, hummus, tzatziki, pickled onions, feta, brown rice & Greek vinaigrette.",
      protein_per_dollar: 3.55,
      protein_per_100kcal: 6.6,
    },
    {
      name: "Steak + Harissa Bowl",
      price_usd: 16.9,
      protein_g: 44,
      calories: 620,
      category: "Bowl",
      flavor_profile: "Charred, spicy",
      note: "High-protein steak with bright harissa kick at 620 kcal.",
      protein_per_dollar: 2.6,
      protein_per_100kcal: 7.1,
    },
    {
      name: "Harissa Avocado Bowl",
      price_usd: 17.85,
      protein_g: 46,
      calories: 830,
      category: "Bowl",
      flavor_profile: "Sweet-heat, creamy",
      note: "Harissa honey chicken, Crazy Feta, hummus, avocado, basmati rice & Super Greens.",
      protein_per_dollar: 2.58,
      protein_per_100kcal: 5.5,
    },
    {
      name: "Greek Goddess Steak Salad",
      price_usd: 16.9,
      protein_g: 42,
      calories: 470,
      category: "Salad",
      flavor_profile: "Herbaceous, lean",
      note: "#1 Cutting pick — 8.9g protein per 100 kcal.",
      protein_per_dollar: 2.49,
      protein_per_100kcal: 8.9,
    },
    {
      name: "Salmon + Yogurt Dill Bowl",
      price_usd: 17.6,
      protein_g: 41,
      calories: 710,
      category: "Bowl",
      flavor_profile: "Glazed, bright dill",
      note: "Glazed salmon, Crazy Feta, hummus, fire-roasted corn, rice & yogurt dill dressing.",
      protein_per_dollar: 2.33,
      protein_per_100kcal: 5.8,
    },
    {
      name: "Pomegranate Glazed Salmon",
      price_usd: 20.55,
      protein_g: 44,
      calories: 1040,
      category: "Bowl",
      flavor_profile: "Sweet-tangy, rich",
      note: "Most expensive bowl on the board ($20.55) and heaviest on calories.",
      protein_per_dollar: 2.14,
      protein_per_100kcal: 4.2,
    },
    {
      name: "Falafel Crunch Bowl",
      price_usd: 12.95,
      protein_g: 21,
      calories: 860,
      category: "Bowl",
      flavor_profile: "Crispy, herby",
      note: "Great crunch & price, lower protein density.",
      protein_per_dollar: 1.62,
      protein_per_100kcal: 2.4,
    },
    {
      name: "Greek Salad (No Protein Add-On)",
      price_usd: 12.95,
      protein_g: 15,
      calories: 580,
      category: "Salad",
      flavor_profile: "Briny, crisp",
      note: "Same $12.95 price as Chicken + Rice, with less than a third of the protein.",
      protein_per_dollar: 1.16,
      protein_per_100kcal: 2.6,
    },
  ],
  group_combo: {
    title: "Nolita Group Split (3 People)",
    summary:
      "Anchor the table with the $12.95 Chicken + Rice value king, balance with sweet-heat Harissa Avocado, and add the crisp Steak Salad for contrast.",
    picks: [
      {
        item_name: "Chicken + Rice Bowl ($12.95)",
        role: "Budget Protein Anchor",
        why: "3.55g/$ winner — mild herb grilled chicken + cool tzatziki base.",
      },
      {
        item_name: "Harissa Avocado Bowl ($17.85)",
        role: "Sweet-Heat & Creamy",
        why: "Spicy harissa honey chicken + rich avocado contrasts the clean grilled bowl.",
      },
      {
        item_name: "Greek Goddess Steak Salad ($16.90)",
        role: "Lean & Crisp Contrast",
        why: "8.9g/100kcal cutting champion adds charred steak + bright crunch.",
      },
    ],
  },
  leaderboard_row: null,
};

export default function MenuScannerApp() {
  const [workflow, setWorkflow] = useState<WorkflowTab>("menu");
  const [groupMode, setGroupMode] = useState<boolean>(true);
  const [groupSize, setGroupSize] = useState<number>(3);
  const [sortMode, setSortMode] = useState<SortMode>("budget");
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardTab>("top");

  const [scanning, setScanning] = useState(false);
  const [scanStage, setScanStage] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>("/cava-nolita-example.png");
  const [isFeaturedExample, setIsFeaturedExample] = useState<boolean>(true);
  const [result, setResult] = useState<MenuAnalysisResult | null>(FEATURED_CAVA_EXAMPLE);

  // Workflow 2: Food Pic Estimator state
  const [foodPriceInput, setFoodPriceInput] = useState<string>("15.25");
  const [foodPreviewUrl, setFoodPreviewUrl] = useState<string | null>(null);
  const [foodScanning, setFoodScanning] = useState(false);
  const [foodError, setFoodError] = useState<string | null>(null);
  const [foodResult, setFoodResult] = useState<FoodAnalysisResult | null>(null);

  const [leaderboard, setLeaderboard] = useState<ScannedMenuRow[]>([]);
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const foodInputRef = useRef<HTMLInputElement>(null);

  // 1. Anonymous Auth (best-effort zero-friction session)
  useEffect(() => {
    async function initAuth() {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session) {
          await supabase.auth.signInAnonymously();
        }
      } catch {
        // Fallback to anon key seamlessly
      }
    }
    initAuth();
  }, []);

  // 2. Initial Leaderboard Fetch + Supabase Realtime Subscription
  useEffect(() => {
    let mounted = true;

    async function fetchLeaderboard() {
      const { data } = await supabase
        .from("scanned_menus")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);
      if (mounted && data) {
        setLeaderboard(data as ScannedMenuRow[]);
      }
    }

    fetchLeaderboard();

    const channel = supabase
      .channel("nyc-protein-leaderboard")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "scanned_menus" },
        (payload) => {
          const newRow = payload.new as ScannedMenuRow;
          setLeaderboard((prev) => {
            if (prev.some((r) => r.id === newRow.id)) return prev;
            return [newRow, ...prev].slice(0, 40);
          });
          setFreshIds((prev) => new Set(prev).add(newRow.id));
          setTimeout(() => {
            setFreshIds((prev) => {
              const next = new Set(prev);
              next.delete(newRow.id);
              return next;
            });
          }, 8000);
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  async function runPreset(presetId: string) {
    setError(null);
    setPreviewUrl(presetId === "cava" ? "/cava-nolita-example.png" : null);
    setIsFeaturedExample(false);
    setScanning(true);
    setScanStage("Analyzing NYC menu & ranking protein per dollar...");

    try {
      const { data, error: fnErr } = await supabase.functions.invoke<MenuAnalysisResult>(
        "analyze-menu",
        {
          body: { preset_id: presetId, group_size: groupSize },
        }
      );

      if (fnErr || !data) {
        throw new Error(fnErr?.message || "Failed to analyze menu");
      }

      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setScanning(false);
      setScanStage("");
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setPreviewUrl(URL.createObjectURL(file));
    setIsFeaturedExample(false);
    setScanning(true);
    setScanStage("Uploading menu photo to Supabase Storage...");

    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("menu-scans")
        .upload(fileName, file, { contentType: file.type, upsert: false });

      if (uploadErr) {
        throw new Error(`Upload failed: ${uploadErr.message}`);
      }

      const { data: pubData } = supabase.storage
        .from("menu-scans")
        .getPublicUrl(fileName);

      setScanStage("Vision AI extracting prices, protein & roasting rip-offs...");

      const { data, error: fnErr } = await supabase.functions.invoke<MenuAnalysisResult>(
        "analyze-menu",
        {
          body: { image_url: pubData.publicUrl, group_size: groupSize },
        }
      );

      if (fnErr || !data) {
        throw new Error(fnErr?.message || "Vision parse failed");
      }

      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Menu scan failed");
    } finally {
      setScanning(false);
      setScanStage("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function runSampleFoodPic() {
    setFoodError(null);
    setFoodPreviewUrl("/cava-nolita-example.png");
    setFoodScanning(true);
    try {
      const priceNum = Number(foodPriceInput) || 15.25;
      const { data, error: fnErr } = await supabase.functions.invoke<FoodAnalysisResult>(
        "analyze-menu",
        {
          body: { mode: "food", preset_id: "cava-bowl-plate", meal_price_usd: priceNum },
        }
      );
      if (fnErr || !data) throw new Error(fnErr?.message || "Failed to analyze meal pic");
      setFoodResult(data);
    } catch (err) {
      setFoodError(err instanceof Error ? err.message : "Food pic analysis failed");
    } finally {
      setFoodScanning(false);
    }
  }

  async function handleFoodFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFoodError(null);
    setFoodPreviewUrl(URL.createObjectURL(file));
    setFoodScanning(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `food-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("menu-scans")
        .upload(fileName, file, { contentType: file.type, upsert: false });
      if (uploadErr) throw new Error(`Upload failed: ${uploadErr.message}`);
      const { data: pubData } = supabase.storage.from("menu-scans").getPublicUrl(fileName);
      const priceNum = Number(foodPriceInput) || undefined;
      const { data, error: fnErr } = await supabase.functions.invoke<FoodAnalysisResult>(
        "analyze-menu",
        {
          body: { mode: "food", image_url: pubData.publicUrl, meal_price_usd: priceNum },
        }
      );
      if (fnErr || !data) throw new Error(fnErr?.message || "Vision meal parse failed");
      setFoodResult(data);
    } catch (err) {
      setFoodError(err instanceof Error ? err.message : "Food pic scan failed");
    } finally {
      setFoodScanning(false);
      if (foodInputRef.current) foodInputRef.current.value = "";
    }
  }

  const sortedItems = useMemo<AnalyzedItem[]>(() => {
    if (!result) return [];
    const copy = [...result.items];
    if (sortMode === "budget") {
      copy.sort((a, b) => b.protein_per_dollar - a.protein_per_dollar);
    } else if (sortMode === "cutting") {
      copy.sort((a, b) => b.protein_per_100kcal - a.protein_per_100kcal);
    } else {
      copy.sort((a, b) => b.protein_g - a.protein_g);
    }
    return copy;
  }, [result, sortMode]);

  const maxMetricValue = useMemo(() => {
    if (sortedItems.length === 0) return 1;
    if (sortMode === "budget") return Math.max(...sortedItems.map((i) => i.protein_per_dollar), 1);
    if (sortMode === "cutting") return Math.max(...sortedItems.map((i) => i.protein_per_100kcal), 1);
    return Math.max(...sortedItems.map((i) => i.protein_g), 1);
  }, [sortedItems, sortMode]);

  const displayedLeaderboard = useMemo(() => {
    const copy = [...leaderboard];
    if (leaderboardTab === "top") {
      copy.sort((a, b) => Number(b.protein_per_dollar) - Number(a.protein_per_dollar));
    } else {
      copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    return copy.slice(0, 12);
  }, [leaderboard, leaderboardTab]);

  return (
    <div className="min-h-screen bg-[#090b0f] text-[#f3f5f8]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#252d3d]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#3ecf8e] text-[#061710] flex items-center justify-center font-black text-sm tracking-tight">
              g/$
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                Protein Per Dollar
              </h1>
              <p className="text-xs text-[#9aa4b8]">
                Snap any NYC menu → instant macro math, rip-off roasts &amp; group splits
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#102a20] text-[#3ecf8e] border border-[#3ecf8e]/30 font-medium">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              Live NYC Feed ({leaderboard.length})
            </span>
          </div>
        </header>

        {/* Dual Workflow Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setWorkflow("menu")}
            className={`p-3.5 rounded-2xl border text-left transition flex items-center gap-3 ${
              workflow === "menu"
                ? "bg-[#102a20]/60 border-[#3ecf8e] text-white"
                : "bg-[#12161f] border-[#252d3d] text-[#9aa4b8] hover:border-[#3ecf8e]/50"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                workflow === "menu"
                  ? "bg-[#3ecf8e] text-[#061710]"
                  : "bg-[#090b0f] border border-[#252d3d] text-[#9aa4b8]"
              }`}
            >
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">1. Menu Scanner &amp; Group Split</div>
              <div className="text-xs text-[#9aa4b8] truncate">
                Rank menu by g/$ + pick complementary group dishes
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setWorkflow("food")}
            className={`p-3.5 rounded-2xl border text-left transition flex items-center gap-3 ${
              workflow === "food"
                ? "bg-[#102a20]/60 border-[#3ecf8e] text-white"
                : "bg-[#12161f] border-[#252d3d] text-[#9aa4b8] hover:border-[#3ecf8e]/50"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                workflow === "food"
                  ? "bg-[#3ecf8e] text-[#061710]"
                  : "bg-[#090b0f] border border-[#252d3d] text-[#9aa4b8]"
              }`}
            >
              <UtensilsCrossed className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">2. Food Pic Estimator</div>
              <div className="text-xs text-[#9aa4b8] truncate">
                Snap your plate → estimate protein/$, cals &amp; sweet finish
              </div>
            </div>
          </button>
        </div>

        {/* ===================== WORKFLOW 2: FOOD PIC ESTIMATOR ===================== */}
        {workflow === "food" && (
          <section className="space-y-4">
            <div className="bg-[#12161f] border border-[#252d3d] rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Camera className="w-4 h-4 text-[#3ecf8e]" />
                    Import a Pic of Your Food
                  </h2>
                  <p className="text-xs text-[#9aa4b8]">
                    Upload a photo of your plate or bowl + price paid → instant macro &amp; g/$ breakdown
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#9aa4b8]">
                  Price paid ($):
                  <input
                    type="number"
                    step="0.25"
                    min="1"
                    value={foodPriceInput}
                    onChange={(e) => setFoodPriceInput(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-[#090b0f] border border-[#252d3d] text-white text-xs font-semibold tabular-nums focus:outline-none focus:border-[#3ecf8e]"
                  />
                </label>
              </div>

              <div
                onClick={() => !foodScanning && foodInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition cursor-pointer ${
                  foodScanning
                    ? "border-[#3ecf8e]/50 bg-[#102a20]/30 cursor-wait"
                    : "border-[#252d3d] hover:border-[#3ecf8e] bg-[#090b0f]/70"
                }`}
              >
                <input
                  ref={foodInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFoodFileChange}
                  className="hidden"
                  disabled={foodScanning}
                />
                {foodScanning ? (
                  <div className="py-3 flex flex-col items-center gap-2">
                    <Loader2 className="w-7 h-7 text-[#3ecf8e] animate-spin" />
                    <p className="text-sm font-medium text-white">
                      Estimating plate components, protein &amp; sweet pairing...
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2.5">
                    <div className="w-12 h-12 rounded-2xl bg-[#191f2c] border border-[#252d3d] flex items-center justify-center text-[#3ecf8e]">
                      <UtensilsCrossed className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Snap or Import a Photo of Your Meal
                      </p>
                      <p className="text-xs text-[#9aa4b8] mt-0.5">
                        Works on bowls, plates, sandwiches, or takeout containers
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#3ecf8e] text-[#061710] text-xs font-semibold">
                        <Upload className="w-3.5 h-3.5" />
                        Upload Food Pic
                      </span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          runSampleFoodPic();
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#191f2c] border border-[#252d3d] hover:border-[#3ecf8e] text-white text-xs font-medium transition"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#3ecf8e]" />
                        Try Sample CAVA Bowl Pic
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {foodError && (
                <div className="p-3 rounded-xl bg-[#2a1418] border border-[#f87171]/40 text-xs text-[#fca5a5] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[#f87171]" />
                  <span>{foodError}</span>
                </div>
              )}
            </div>

            {foodResult && (
              <div className="bg-[#12161f] border border-[#3ecf8e]/40 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#3ecf8e]/15 text-[#3ecf8e] border border-[#3ecf8e]/30">
                      Food Pic Estimate · {foodResult.restaurant_guess}
                    </span>
                    <h3 className="text-lg font-bold text-white mt-1.5">
                      {foodResult.dish_name}
                    </h3>
                    <p className="text-xs text-[#a7f3d0] mt-1">{foodResult.verdict}</p>
                  </div>
                  {foodPreviewUrl && (
                    <img
                      src={foodPreviewUrl}
                      alt="Uploaded meal"
                      className="w-full sm:w-36 h-24 rounded-xl object-cover border border-[#252d3d]"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="p-3 rounded-xl bg-[#102a20] border border-[#3ecf8e]/40">
                    <div className="text-lg font-black text-[#3ecf8e] tabular-nums">
                      {foodResult.protein_per_dollar.toFixed(2)}g/$
                    </div>
                    <div className="text-xs text-[#a7f3d0]">Protein / Dollar</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#090b0f] border border-[#252d3d]">
                    <div className="text-lg font-bold text-white tabular-nums">
                      {foodResult.protein_g}g
                    </div>
                    <div className="text-xs text-[#9aa4b8]">Est. Protein</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#090b0f] border border-[#252d3d]">
                    <div className="text-lg font-bold text-white tabular-nums">
                      {foodResult.calories}
                    </div>
                    <div className="text-xs text-[#9aa4b8]">
                      kcal ({foodResult.protein_per_100kcal}g/100)
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#090b0f] border border-[#252d3d]">
                    <div className="text-lg font-bold text-white tabular-nums">
                      ${foodResult.estimated_price_usd.toFixed(2)}
                    </div>
                    <div className="text-xs text-[#9aa4b8]">Meal Price</div>
                  </div>
                </div>

                {/* Plate Breakdown */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#9aa4b8]">
                    Detected Plate Breakdown
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {foodResult.components.map((c, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-[#090b0f] border border-[#252d3d] flex items-center justify-between text-xs"
                      >
                        <span className="text-white font-medium">{c.name}</span>
                        <span className="text-[#9aa4b8] tabular-nums shrink-0 ml-2">
                          <strong className="text-[#3ecf8e]">{c.protein_g}g</strong> · {c.calories} kcal
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Complementary Sweet Finish */}
                {foodResult.sweet_finish && (
                  <div className="p-3.5 rounded-xl bg-[#191f2c] border border-[#fbbf24]/40 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold uppercase tracking-wider text-[#fbbf24]">
                        Complementary Sweet Finish
                      </span>
                      <span className="text-[#fde68a] font-semibold tabular-nums">
                        {foodResult.sweet_finish.calories} kcal · {foodResult.sweet_finish.sugar_g}g sugar
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {foodResult.sweet_finish.name}
                    </div>
                    <p className="text-xs text-[#9aa4b8]">{foodResult.sweet_finish.why}</p>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ===================== WORKFLOW 1: MENU SCANNER & GROUP SPLIT ===================== */}
        {workflow === "menu" && result && (
          <section className="space-y-4">
            <div className="bg-[#12161f] border border-[#252d3d] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {isFeaturedExample && (
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#3ecf8e]/15 text-[#3ecf8e] border border-[#3ecf8e]/30">
                      Live NYC Example
                    </span>
                  )}
                  <span className="text-xs text-[#9aa4b8]">
                    {result.items.length} menu items parsed &amp; ranked
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#3ecf8e] shrink-0" />
                  {result.restaurant_name}
                </h2>
                <p className="text-xs text-[#9aa4b8]">
                  {isFeaturedExample
                    ? "Screenshot from CAVA's live Nolita menu → instant protein-per-dollar verdict & group split. Scroll down to scan your own menu."
                    : "Ranked by protein per dollar with complementary group dish recommendations below."}
                </p>
              </div>
              {previewUrl && (
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 group relative block overflow-hidden rounded-xl border border-[#252d3d] hover:border-[#3ecf8e] transition"
                >
                  <img
                    src={previewUrl}
                    alt="Scanned CAVA Nolita menu screenshot"
                    className="w-full sm:w-52 h-28 object-cover object-top"
                  />
                  <span className="absolute bottom-1.5 right-1.5 text-[10px] font-semibold px-2 py-0.5 rounded bg-black/75 text-white">
                    Menu Screenshot
                  </span>
                </a>
              )}
            </div>

            {/* Winner + Rip-Off Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* The Winner */}
              <div className="bg-gradient-to-br from-[#102a20] to-[#12161f] border border-[#3ecf8e]/50 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#3ecf8e]">
                    <Trophy className="w-4 h-4" />
                    The Winner
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#3ecf8e] text-[#061710] text-xs font-black tabular-nums">
                    {result.winner.protein_per_dollar.toFixed(2)}g / $
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-white leading-snug">
                    {result.winner.name}
                  </h3>
                  <p className="text-xs text-[#a7f3d0] mt-1 tabular-nums">
                    {result.winner.protein_g}g protein for ${result.winner.price_usd.toFixed(2)} ·{" "}
                    {result.winner.calories} kcal ({result.winner.protein_per_100kcal}g/100kcal)
                  </p>
                </div>
                <p className="text-xs text-[#d1fae5]/80 bg-[#090b0f]/40 rounded-xl p-2.5 border border-[#3ecf8e]/20">
                  {result.winner.note}
                </p>
              </div>

              {/* The Rip-Off */}
              <div className="bg-gradient-to-br from-[#2a1418] to-[#12161f] border border-[#f87171]/40 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#f87171]">
                    <Flame className="w-4 h-4" />
                    The Rip-Off
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#f87171]/20 text-[#fca5a5] border border-[#f87171]/40 text-xs font-bold tabular-nums">
                    {result.rip_off.protein_per_dollar.toFixed(2)}g / $
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-white leading-snug">
                    {result.rip_off.name}
                  </h3>
                  <p className="text-xs text-[#fca5a5] mt-1 tabular-nums">
                    Only {result.rip_off.protein_g}g protein for ${result.rip_off.price_usd.toFixed(2)}
                  </p>
                </div>
                <p className="text-xs text-[#fecaca] italic bg-[#090b0f]/40 rounded-xl p-2.5 border border-[#f87171]/20">
                  &ldquo;{result.rip_off.roast}&rdquo;
                </p>
              </div>
            </div>

            {/* Complementary Group Combo */}
            {result.group_combo && (
              <div
                className={`rounded-2xl p-5 border space-y-3 transition ${
                  groupMode
                    ? "bg-[#191f2c] border-[#fbbf24]/50"
                    : "bg-[#12161f] border-[#252d3d]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#fbbf24]" />
                    <h3 className="text-sm font-bold text-white">
                      {result.group_combo.title}
                    </h3>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#fbbf24]/15 text-[#fbbf24] border border-[#fbbf24]/30 font-medium">
                    Complementary Group Split
                  </span>
                </div>
                <p className="text-xs text-[#9aa4b8]">{result.group_combo.summary}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {result.group_combo.picks.map((pick, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[#090b0f] border border-[#252d3d] space-y-1"
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#fbbf24]">
                        {pick.role}
                      </div>
                      <div className="text-xs font-semibold text-white leading-snug">
                        {pick.item_name}
                      </div>
                      <p className="text-xs text-[#9aa4b8] leading-relaxed">{pick.why}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Sort Toggles + Ranked List */}
            <div className="bg-[#12161f] border border-[#252d3d] rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#9aa4b8]">
                  Full Menu Breakdown
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: "budget", label: "Best g/$ (Budget)" },
                    { id: "cutting", label: "Best g/100kcal (Cutting)" },
                    { id: "bulking", label: "Max Protein (Bulking)" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSortMode(tab.id as SortMode)}
                      className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition ${
                        sortMode === tab.id
                          ? "bg-[#3ecf8e] text-[#061710] border-[#3ecf8e]"
                          : "bg-[#090b0f] text-[#9aa4b8] border-[#252d3d] hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {sortedItems.map((item, idx) => {
                  const metricVal =
                    sortMode === "budget"
                      ? item.protein_per_dollar
                      : sortMode === "cutting"
                      ? item.protein_per_100kcal
                      : item.protein_g;
                  const metricLabel =
                    sortMode === "budget"
                      ? `${item.protein_per_dollar.toFixed(2)}g / $`
                      : sortMode === "cutting"
                      ? `${item.protein_per_100kcal}g / 100kcal`
                      : `${item.protein_g}g protein`;
                  const pct = Math.max(8, Math.round((metricVal / maxMetricValue) * 100));

                  return (
                    <div
                      key={`${item.name}-${idx}`}
                      className="p-3.5 rounded-xl bg-[#090b0f] border border-[#252d3d] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-[#9aa4b8] tabular-nums">
                              #{idx + 1}
                            </span>
                            <span className="text-sm font-semibold text-white">
                              {item.name}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#191f2c] text-[#9aa4b8] border border-[#252d3d]">
                              {item.flavor_profile}
                            </span>
                          </div>
                          <p className="text-xs text-[#9aa4b8] mt-1">{item.note}</p>
                        </div>
                        <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-lg bg-[#102a20] text-[#3ecf8e] border border-[#3ecf8e]/30 tabular-nums">
                          {metricLabel}
                        </span>
                      </div>

                      {/* Metric Progress Bar */}
                      <div className="w-full h-1.5 rounded-full bg-[#191f2c] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3ecf8e] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center gap-4 text-xs text-[#9aa4b8] tabular-nums">
                        <span>
                          <strong className="text-white">{item.protein_g}g</strong> protein
                        </span>
                        <span>
                          <strong className="text-white">${item.price_usd.toFixed(2)}</strong>
                        </span>
                        <span>
                          <strong className="text-white">{item.calories}</strong> kcal
                        </span>
                        <span className="ml-auto hidden sm:inline">
                          {item.protein_per_dollar.toFixed(2)}g/$ · {item.protein_per_100kcal}g/100kcal
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ===================== SCAN YOUR OWN MENU ===================== */}
        {workflow === "menu" && (
        <section id="scanner" className="bg-[#12161f] border border-[#252d3d] rounded-2xl p-4 sm:p-6 space-y-5 scroll-mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Scan Your Own Menu</h2>
              <p className="text-xs text-[#9aa4b8]">
                Upload any restaurant menu photo or tap another NYC spot
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex p-1 rounded-xl bg-[#090b0f] border border-[#252d3d]">
                <button
                  type="button"
                  onClick={() => setGroupMode(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    !groupMode
                      ? "bg-[#3ecf8e] text-[#061710]"
                      : "text-[#9aa4b8] hover:text-white"
                  }`}
                >
                  Solo Order
                </button>
                <button
                  type="button"
                  onClick={() => setGroupMode(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    groupMode
                      ? "bg-[#3ecf8e] text-[#061710]"
                      : "text-[#9aa4b8] hover:text-white"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Going with a Group
                </button>
              </div>

              {groupMode && (
                <div className="flex items-center gap-1.5 text-xs text-[#9aa4b8]">
                  {[2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setGroupSize(n)}
                      className={`w-7 h-7 rounded-lg border font-semibold transition ${
                        groupSize === n
                          ? "bg-[#3ecf8e]/15 border-[#3ecf8e] text-[#3ecf8e]"
                          : "bg-[#090b0f] border-[#252d3d] text-[#9aa4b8] hover:text-white"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div
            onClick={() => !scanning && fileInputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-2xl p-6 text-center transition cursor-pointer ${
              scanning
                ? "border-[#3ecf8e]/50 bg-[#102a20]/30 cursor-wait"
                : "border-[#252d3d] hover:border-[#3ecf8e] bg-[#090b0f]/70"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              disabled={scanning}
            />

            {scanning ? (
              <div className="py-3 flex flex-col items-center gap-2.5">
                <Loader2 className="w-7 h-7 text-[#3ecf8e] animate-spin" />
                <p className="text-sm font-medium text-white">{scanStage}</p>
                <p className="text-xs text-[#9aa4b8]">
                  Calculating g/$ ratios &amp; streaming to the NYC leaderboard...
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2.5">
                <div className="w-12 h-12 rounded-2xl bg-[#191f2c] border border-[#252d3d] flex items-center justify-center text-[#3ecf8e]">
                  <Camera className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    Snap a Menu Photo or Upload Screenshot
                  </p>
                  <p className="text-xs text-[#9aa4b8] mt-0.5">
                    Works with restaurant boards, paper menus, or DoorDash screenshots
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 mt-1 px-3.5 py-1.5 rounded-lg bg-[#3ecf8e] text-[#061710] text-xs font-semibold">
                  <Upload className="w-3.5 h-3.5" />
                  Choose Photo
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#9aa4b8]">
              <span>Or tap a pre-loaded NYC spot (instant demo):</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {NYC_PRESETS.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  disabled={scanning}
                  onClick={() => runPreset(spot.id)}
                  className="text-left p-3 rounded-xl bg-[#090b0f] border border-[#252d3d] hover:border-[#3ecf8e] transition disabled:opacity-50"
                >
                  <div className="text-sm font-semibold text-white">{spot.label}</div>
                  <div className="text-xs text-[#9aa4b8] mt-0.5">{spot.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#2a1418] border border-[#f87171]/40 text-xs text-[#fca5a5] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#f87171]" />
              <span>{error}</span>
            </div>
          )}
        </section>
        )}

        {/* ===================== LIVE NYC LEADERBOARD ===================== */}
        <section className="bg-[#12161f] border border-[#252d3d] rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#3ecf8e] animate-pulse" />
                Live NYC Protein-Per-Dollar Leaderboard
              </h2>
              <p className="text-xs text-[#9aa4b8]">
                Powered by Supabase Realtime — every menu scanned in the room streams in live
              </p>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-[#090b0f] border border-[#252d3d] text-xs">
              <button
                type="button"
                onClick={() => setLeaderboardTab("top")}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  leaderboardTab === "top"
                    ? "bg-[#3ecf8e] text-[#061710]"
                    : "text-[#9aa4b8] hover:text-white"
                }`}
              >
                Top Deals
              </button>
              <button
                type="button"
                onClick={() => setLeaderboardTab("recent")}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  leaderboardTab === "recent"
                    ? "bg-[#3ecf8e] text-[#061710]"
                    : "text-[#9aa4b8] hover:text-white"
                }`}
              >
                Latest Live
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#252d3d] border border-[#252d3d] rounded-xl overflow-hidden bg-[#090b0f]">
            {displayedLeaderboard.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#9aa4b8]">
                No scans yet — tap a spot above to kick off the NYC leaderboard.
              </div>
            ) : (
              displayedLeaderboard.map((row, idx) => {
                const isNew = freshIds.has(row.id);
                return (
                  <div
                    key={row.id}
                    className={`p-3.5 flex items-center justify-between gap-3 transition ${
                      isNew ? "bg-[#102a20]/60" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-center text-xs font-bold text-[#9aa4b8] tabular-nums shrink-0">
                        {leaderboardTab === "top" ? `#${idx + 1}` : "•"}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-white truncate">
                            {row.best_item}
                          </span>
                          {isNew && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#3ecf8e] text-[#061710]">
                              LIVE
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#9aa4b8] truncate">
                          {row.restaurant_name} · {row.protein_g}g protein for $
                          {Number(row.price_usd).toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-black px-2.5 py-1 rounded-lg bg-[#102a20] text-[#3ecf8e] border border-[#3ecf8e]/30 tabular-nums">
                      {Number(row.protein_per_dollar).toFixed(2)}g / $
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
