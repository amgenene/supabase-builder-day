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

const INITIAL_CAVA_RESULT: MenuAnalysisResult = {
  restaurant_name: "CAVA (Nolita · 50 Spring St)",
  winner: {
    name: "Chicken + Rice",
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
      name: "Chicken + Rice",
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
      name: "Steak + Harissa",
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
      name: "Harissa Avocado",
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
      name: "Salmon + Yogurt Dill",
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
      name: "Falafel Crunch",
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
        item_name: "Chicken + Rice ($12.95)",
        role: "Budget Protein Anchor",
        why: "3.55g/$ winner — mild herb grilled chicken + cool tzatziki base.",
      },
      {
        item_name: "Harissa Avocado ($17.85)",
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
  const [isInitialSample, setIsInitialSample] = useState<boolean>(true);
  const [result, setResult] = useState<MenuAnalysisResult>(INITIAL_CAVA_RESULT);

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
  const verdictRef = useRef<HTMLElement>(null);

  // Initial Leaderboard Fetch + Supabase Realtime Subscription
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
    setIsInitialSample(false);
    setScanning(true);
    setScanStage("Analyzing NYC menu & ranking protein per dollar...");

    try {
      const { data, error: fnErr } = await supabase.functions.invoke<MenuAnalysisResult>(
        "analyze-menu",
        {
          body: { mode: "menu", preset_id: presetId, group_size: groupSize },
        }
      );

      if (fnErr || !data) {
        throw new Error(fnErr?.message || "Failed to analyze menu");
      }

      setResult(data);
      setTimeout(() => verdictRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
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
    setIsInitialSample(false);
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

      setScanStage("Gemini Vision extracting prices, protein & group splits...");

      const { data, error: fnErr } = await supabase.functions.invoke<MenuAnalysisResult>(
        "analyze-menu",
        {
          body: { mode: "menu", image_url: pubData.publicUrl, group_size: groupSize },
        }
      );

      if (fnErr || !data) {
        throw new Error(fnErr?.message || "Vision parse failed");
      }

      setResult(data);
      setTimeout(() => verdictRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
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
    <div className="min-h-screen bg-[#fafaf9] text-[#18181b]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-stone-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-sm tracking-tight shadow-sm">
              g/$
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-stone-900">
                Protein Per Dollar
              </h1>
              <p className="text-xs text-stone-500">
                Snap any NYC menu or food pic → instant g/$ math, rip-off roasts &amp; group splits
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-600" />
            Live NYC Feed ({leaderboard.length})
          </span>
        </header>

        {/* Dual Workflow Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setWorkflow("menu")}
            className={`p-3.5 rounded-2xl border text-left transition flex items-center gap-3 shadow-xs ${
              workflow === "menu"
                ? "bg-white border-emerald-600 ring-2 ring-emerald-600/15"
                : "bg-white/80 border-stone-200 hover:border-stone-300"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                workflow === "menu"
                  ? "bg-emerald-600 text-white"
                  : "bg-stone-100 text-stone-500"
              }`}
            >
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900">1. Menu Scanner &amp; Group Split</div>
              <div className="text-xs text-stone-500 truncate">
                Rank any menu by g/$ + complementary group dishes
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setWorkflow("food")}
            className={`p-3.5 rounded-2xl border text-left transition flex items-center gap-3 shadow-xs ${
              workflow === "food"
                ? "bg-white border-emerald-600 ring-2 ring-emerald-600/15"
                : "bg-white/80 border-stone-200 hover:border-stone-300"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                workflow === "food"
                  ? "bg-emerald-600 text-white"
                  : "bg-stone-100 text-stone-500"
              }`}
            >
              <UtensilsCrossed className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-stone-900">2. Food Pic Estimator</div>
              <div className="text-xs text-stone-500 truncate">
                Snap your plate → estimate protein/$, cals &amp; sweet finish
              </div>
            </div>
          </button>
        </div>

        {/* ===================== WORKFLOW 2: FOOD PIC ESTIMATOR ===================== */}
        {workflow === "food" && (
          <section className="space-y-4">
            <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Camera className="w-4 h-4 text-emerald-600" />
                    Import a Pic of Your Food
                  </h2>
                  <p className="text-xs text-stone-500">
                    Upload a photo of your plate or bowl + price paid → instant macro &amp; g/$ breakdown
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-stone-600">
                  Price paid ($):
                  <input
                    type="number"
                    step="0.25"
                    min="1"
                    value={foodPriceInput}
                    onChange={(e) => setFoodPriceInput(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-stone-50 border border-stone-300 text-stone-900 text-xs font-semibold tabular-nums focus:outline-none focus:border-emerald-600"
                  />
                </label>
              </div>

              <div
                onClick={() => !foodScanning && foodInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition cursor-pointer ${
                  foodScanning
                    ? "border-emerald-400 bg-emerald-50/50 cursor-wait"
                    : "border-stone-300 hover:border-emerald-500 bg-stone-50/70"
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
                    <Loader2 className="w-7 h-7 text-emerald-600 animate-spin" />
                    <p className="text-sm font-semibold text-stone-900">
                      Gemini Vision estimating plate components, protein &amp; sweet pairing...
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2.5">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-stone-200 shadow-xs flex items-center justify-center text-emerald-600">
                      <UtensilsCrossed className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-stone-900">
                        Snap or Import a Photo of Your Meal
                      </p>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Works on bowls, plates, sandwiches, or takeout containers
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold shadow-xs">
                        <Upload className="w-3.5 h-3.5" />
                        Upload Food Pic
                      </span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          runSampleFoodPic();
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-stone-300 hover:border-emerald-500 text-stone-800 text-xs font-semibold transition"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        Try Sample CAVA Bowl Pic
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {foodError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{foodError}</span>
                </div>
              )}
            </div>

            {foodResult && (
              <div className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-4 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Food Pic Estimate · {foodResult.restaurant_guess}
                    </span>
                    <h3 className="text-lg font-bold text-stone-900 mt-1.5">
                      {foodResult.dish_name}
                    </h3>
                    <p className="text-xs text-emerald-700 font-medium mt-1">{foodResult.verdict}</p>
                  </div>
                  {foodPreviewUrl && (
                    <img
                      src={foodPreviewUrl}
                      alt="Uploaded meal"
                      className="w-full sm:w-36 h-24 rounded-xl object-cover border border-stone-200"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-lg font-black text-emerald-700 tabular-nums">
                      {foodResult.protein_per_dollar.toFixed(2)}g/$
                    </div>
                    <div className="text-xs text-emerald-800">Protein / Dollar</div>
                  </div>
                  <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                    <div className="text-lg font-bold text-stone-900 tabular-nums">
                      {foodResult.protein_g}g
                    </div>
                    <div className="text-xs text-stone-500">Est. Protein</div>
                  </div>
                  <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                    <div className="text-lg font-bold text-stone-900 tabular-nums">
                      {foodResult.calories}
                    </div>
                    <div className="text-xs text-stone-500">
                      kcal ({foodResult.protein_per_100kcal}g/100)
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                    <div className="text-lg font-bold text-stone-900 tabular-nums">
                      ${foodResult.estimated_price_usd.toFixed(2)}
                    </div>
                    <div className="text-xs text-stone-500">Meal Price</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Detected Plate Breakdown
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {foodResult.components.map((c, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs"
                      >
                        <span className="text-stone-900 font-medium">{c.name}</span>
                        <span className="text-stone-500 tabular-nums shrink-0 ml-2">
                          <strong className="text-emerald-700">{c.protein_g}g</strong> · {c.calories} kcal
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {foodResult.sweet_finish && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold uppercase tracking-wider text-amber-800">
                        Complementary Sweet Finish
                      </span>
                      <span className="text-amber-900 font-semibold tabular-nums">
                        {foodResult.sweet_finish.calories} kcal · {foodResult.sweet_finish.sugar_g}g sugar
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-stone-900">
                      {foodResult.sweet_finish.name}
                    </div>
                    <p className="text-xs text-stone-600">{foodResult.sweet_finish.why}</p>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ===================== WORKFLOW 1: UNIFIED MENU SCANNER + RESULT ===================== */}
        {workflow === "menu" && (
          <>
            {/* Scanner Bar (Always at top so uploading & results feel 100% unified) */}
            <section
              id="scanner"
              className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-stone-900">
                    Scan Any Menu Photo or Pick an NYC Spot
                  </h2>
                  <p className="text-xs text-stone-500">
                    Upload a screenshot or menu board to replace the verdict below in real time
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex p-1 rounded-xl bg-stone-100 border border-stone-200">
                    <button
                      type="button"
                      onClick={() => setGroupMode(false)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        !groupMode
                          ? "bg-white text-stone-900 shadow-xs"
                          : "text-stone-500 hover:text-stone-900"
                      }`}
                    >
                      Solo
                    </button>
                    <button
                      type="button"
                      onClick={() => setGroupMode(true)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        groupMode
                          ? "bg-white text-stone-900 shadow-xs"
                          : "text-stone-500 hover:text-stone-900"
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 text-amber-600" />
                      Group Split
                    </button>
                  </div>

                  {groupMode && (
                    <div className="flex items-center gap-1 text-xs">
                      {[2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setGroupSize(n)}
                          className={`w-7 h-7 rounded-lg border font-semibold transition ${
                            groupSize === n
                              ? "bg-amber-50 border-amber-400 text-amber-800"
                              : "bg-white border-stone-200 text-stone-500 hover:text-stone-900"
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
                {/* Upload Dropzone */}
                <div
                  onClick={() => !scanning && fileInputRef.current?.click()}
                  className={`md:col-span-5 border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center text-center transition cursor-pointer ${
                    scanning
                      ? "border-emerald-400 bg-emerald-50/50 cursor-wait"
                      : "border-stone-300 hover:border-emerald-500 bg-stone-50/70"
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
                    <div className="flex flex-col items-center gap-1.5 py-1">
                      <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
                      <p className="text-xs font-semibold text-stone-900">{scanStage}</p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold shadow-xs">
                        <Upload className="w-3.5 h-3.5" />
                        Upload Menu Photo
                      </span>
                      <p className="text-[11px] text-stone-500">
                        Menu board, paper menu, or screenshot
                      </p>
                    </div>
                  )}
                </div>

                {/* 4 Quick NYC Presets */}
                <div className="md:col-span-7 grid grid-cols-2 gap-2">
                  {NYC_PRESETS.map((spot) => (
                    <button
                      key={spot.id}
                      type="button"
                      disabled={scanning}
                      onClick={() => runPreset(spot.id)}
                      className="text-left p-3 rounded-xl bg-stone-50 border border-stone-200 hover:border-emerald-500 hover:bg-white transition disabled:opacity-50"
                    >
                      <div className="text-sm font-semibold text-stone-900">{spot.label}</div>
                      <div className="text-xs text-stone-500">{spot.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}
            </section>

            {/* Unified Ranked Verdict (Identical for sample & uploaded menus) */}
            <section ref={verdictRef} className="space-y-4 scroll-mt-6">
              <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {isInitialSample ? "Sample NYC Scan" : "Live Scan Verdict"}
                    </span>
                    <span className="text-xs text-stone-500">
                      {result.items.length} menu items parsed &amp; ranked
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold tracking-tight text-stone-900 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                    {result.restaurant_name}
                  </h2>
                </div>
                {previewUrl && (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 relative block overflow-hidden rounded-xl border border-stone-200 hover:border-emerald-500 transition"
                  >
                    <img
                      src={previewUrl}
                      alt="Scanned menu preview"
                      className="w-full sm:w-44 h-24 object-cover object-top"
                    />
                    <span className="absolute bottom-1.5 right-1.5 text-[10px] font-semibold px-2 py-0.5 rounded bg-stone-900/80 text-white">
                      Scanned Menu
                    </span>
                  </a>
                )}
              </div>

              {/* Winner + Rip-Off Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                      <Trophy className="w-4 h-4 text-emerald-600" />
                      The Winner
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-xs font-black tabular-nums">
                      {result.winner.protein_per_dollar.toFixed(2)}g / $
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900 leading-snug">
                      {result.winner.name}
                    </h3>
                    <p className="text-xs text-emerald-900 mt-1 tabular-nums font-medium">
                      {result.winner.protein_g}g protein for ${result.winner.price_usd.toFixed(2)} ·{" "}
                      {result.winner.calories} kcal ({result.winner.protein_per_100kcal}g/100kcal)
                    </p>
                  </div>
                  <p className="text-xs text-stone-700 bg-white/80 rounded-xl p-2.5 border border-emerald-200/80">
                    {result.winner.note}
                  </p>
                </div>

                <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700">
                      <Flame className="w-4 h-4 text-rose-600" />
                      The Rip-Off
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold tabular-nums">
                      {result.rip_off.protein_per_dollar.toFixed(2)}g / $
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900 leading-snug">
                      {result.rip_off.name}
                    </h3>
                    <p className="text-xs text-rose-800 mt-1 tabular-nums font-medium">
                      Only {result.rip_off.protein_g}g protein for ${result.rip_off.price_usd.toFixed(2)}
                    </p>
                  </div>
                  <p className="text-xs text-rose-900 italic bg-white/80 rounded-xl p-2.5 border border-rose-200/80">
                    &ldquo;{result.rip_off.roast}&rdquo;
                  </p>
                </div>
              </div>

              {/* Complementary Group Combo */}
              {result.group_combo && groupMode && (
                <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-amber-700" />
                      <h3 className="text-sm font-bold text-stone-900">
                        {result.group_combo.title}
                      </h3>
                    </div>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 font-semibold">
                      Complementary Group Split
                    </span>
                  </div>
                  <p className="text-xs text-stone-600">{result.group_combo.summary}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {result.group_combo.picks.map((pick, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-white border border-amber-200/80 space-y-1"
                      >
                        <div className="text-[11px] font-bold uppercase tracking-wide text-amber-700">
                          {pick.role}
                        </div>
                        <div className="text-xs font-bold text-stone-900 leading-snug">
                          {pick.item_name}
                        </div>
                        <p className="text-xs text-stone-600 leading-relaxed">{pick.why}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Sort Toggles + Ranked List */}
              <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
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
                        className={`text-xs px-3 py-1.5 rounded-lg border font-semibold transition ${
                          sortMode === tab.id
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-stone-50 text-stone-600 border-stone-200 hover:text-stone-900"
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
                        className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-stone-400 tabular-nums">
                                #{idx + 1}
                              </span>
                              <span className="text-sm font-bold text-stone-900">
                                {item.name}
                              </span>
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-white text-stone-600 border border-stone-200">
                                {item.flavor_profile}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 mt-1">{item.note}</p>
                          </div>
                          <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                            {metricLabel}
                          </span>
                        </div>

                        <div className="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="flex items-center gap-4 text-xs text-stone-500 tabular-nums">
                          <span>
                            <strong className="text-stone-900">{item.protein_g}g</strong> protein
                          </span>
                          <span>
                            <strong className="text-stone-900">${item.price_usd.toFixed(2)}</strong>
                          </span>
                          <span>
                            <strong className="text-stone-900">{item.calories}</strong> kcal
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
          </>
        )}

        {/* ===================== LIVE NYC LEADERBOARD ===================== */}
        <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Radio className="w-4 h-4 text-emerald-600 animate-pulse" />
                Live NYC Protein-Per-Dollar Leaderboard
              </h2>
              <p className="text-xs text-stone-500">
                Powered by Supabase Realtime — every menu or meal scanned streams in live
              </p>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-stone-100 border border-stone-200 text-xs">
              <button
                type="button"
                onClick={() => setLeaderboardTab("top")}
                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                  leaderboardTab === "top"
                    ? "bg-white text-stone-900 shadow-xs"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                Top Deals
              </button>
              <button
                type="button"
                onClick={() => setLeaderboardTab("recent")}
                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                  leaderboardTab === "recent"
                    ? "bg-white text-stone-900 shadow-xs"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                Latest Live
              </button>
            </div>
          </div>

          <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl overflow-hidden bg-stone-50/50">
            {displayedLeaderboard.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500">
                No scans yet — upload a menu or tap a spot above to kick off the NYC leaderboard.
              </div>
            ) : (
              displayedLeaderboard.map((row, idx) => {
                const isNew = freshIds.has(row.id);
                return (
                  <div
                    key={row.id}
                    className={`p-3.5 flex items-center justify-between gap-3 transition ${
                      isNew ? "bg-emerald-50" : "bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-center text-xs font-bold text-stone-400 tabular-nums shrink-0">
                        {leaderboardTab === "top" ? `#${idx + 1}` : "•"}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-stone-900 truncate">
                            {row.best_item}
                          </span>
                          {isNew && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                              LIVE
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-stone-500 truncate">
                          {row.restaurant_name} · {row.protein_g}g protein for $
                          {Number(row.price_usd).toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-black px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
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
