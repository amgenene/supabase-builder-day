import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { encodeBase64 } from "jsr:@std/encoding/base64";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface RawMenuItem {
  name: string;
  price_usd: number;
  protein_g: number;
  calories: number;
  category: string;
  flavor_profile: string;
  note: string;
}

interface AnalyzedItem extends RawMenuItem {
  protein_per_dollar: number;
  protein_per_100kcal: number;
}

interface GroupPick {
  item_name: string;
  role: string;
  why: string;
}

interface GroupCombo {
  title: string;
  summary: string;
  picks: GroupPick[];
}

interface PresetMenu {
  restaurant_name: string;
  rip_off_roast: string;
  items: RawMenuItem[];
  group_combo: GroupCombo;
}

const PRESETS: Record<string, PresetMenu> = {
  chipotle: {
    restaurant_name: "Chipotle (Midtown)",
    rip_off_roast: "$5.75 for 4g of protein — paying $1.44 per gram just to chew salty lime chips.",
    items: [
      { name: "Double Chicken Bowl (Light Rice, Black Beans)", price_usd: 14.5, protein_g: 72, calories: 640, category: "Entree", flavor_profile: "Smoky, savory", note: "Ask for extra fajita veggies + pico for free volume." },
      { name: "Chicken Burrito Bowl (Standard)", price_usd: 11.25, protein_g: 45, calories: 590, category: "Entree", flavor_profile: "Savory, mild", note: "Black beans add 8g extra protein." },
      { name: "Double Steak Salad (No Dressing)", price_usd: 16.4, protein_g: 68, calories: 560, category: "Entree", flavor_profile: "Charred, rich", note: "Top cutting pick if you swap vinaigrette for salsa." },
      { name: "Barbacoa Burrito Bowl", price_usd: 12.65, protein_g: 42, calories: 610, category: "Entree", flavor_profile: "Braised, spicy", note: "Tender shredded beef with solid value." },
      { name: "Sofritas Veggie Bowl", price_usd: 11.25, protein_g: 24, calories: 540, category: "Entree", flavor_profile: "Spiced tofu", note: "Add pinto beans to push protein over 30g." },
      { name: "Chicken Quesadilla", price_usd: 12.45, protein_g: 48, calories: 820, category: "Entree", flavor_profile: "Cheesy, toasted", note: "High protein, heavier on calories." },
      { name: "Chips & Guacamole", price_usd: 5.75, protein_g: 4, calories: 770, category: "Side", flavor_profile: "Salty, creamy", note: "Great with friends, brutal for protein-per-dollar." }
    ],
    group_combo: {
      title: "The Midtown Table Split (3 People)",
      summary: "Anchor the table with double-protein bowls, balance the heat with bright salsas, and split one side so nobody blows $25.",
      picks: [
        { item_name: "Double Chicken Bowl (Light Rice, Black Beans)", role: "Protein Anchor", why: "72g protein base that splits cleanly or fuels the hungriest person." },
        { item_name: "Double Steak Salad (No Dressing)", role: "Fresh & Acidic Contrast", why: "Crisp romaine + charred steak cuts the richness of beans and rice." },
        { item_name: "Chips & Guacamole", role: "Table Shareable", why: "Split 3 ways it's under $2/person and adds crunchy texture contrast." }
      ]
    }
  },
  sweetgreen: {
    restaurant_name: "Sweetgreen (Flatiron)",
    rip_off_roast: "$14.95 for 11g of protein — $1.36/g for crunchy leaves and good lighting.",
    items: [
      { name: "Hot Honey Chicken Plate (Extra Chicken)", price_usd: 18.95, protein_g: 64, calories: 680, category: "Plate", flavor_profile: "Sweet-heat, savory", note: "Best protein-per-dollar hack on the Sweetgreen menu." },
      { name: "Miso Glazed Salmon Plate", price_usd: 18.45, protein_g: 46, calories: 640, category: "Plate", flavor_profile: "Umami, glazed", note: "Omega-3 rich with balanced carbs." },
      { name: "Harvest Bowl (Extra Chicken)", price_usd: 18.25, protein_g: 56, calories: 760, category: "Bowl", flavor_profile: "Sweet potato, earthy", note: "Hearty bulking bowl; dressing on the side saves 140 kcal." },
      { name: "Chicken Pesto Parm", price_usd: 15.95, protein_g: 44, calories: 630, category: "Bowl", flavor_profile: "Herby, savory", note: "Strong everyday ratio without add-ons." },
      { name: "Shroomami", price_usd: 15.45, protein_g: 22, calories: 620, category: "Bowl", flavor_profile: "Roasted umami", note: "Delicious flavor, low protein density." },
      { name: "Kale Caesar (No Protein Add-On)", price_usd: 14.95, protein_g: 11, calories: 470, category: "Salad", flavor_profile: "Garlicky, crisp", note: "Needs blackened chicken to justify the NYC price tag." }
    ],
    group_combo: {
      title: "Flatiron Group Lunch (2–3 People)",
      summary: "Pair warm sweet-heat protein with a crisp, garlicky salad so the table gets hot + cold contrast.",
      picks: [
        { item_name: "Hot Honey Chicken Plate (Extra Chicken)", role: "Warm Protein Anchor", why: "Sweet-spicy blackened chicken brings the heavy macros." },
        { item_name: "Miso Glazed Salmon Plate", role: "Umami Counterpart", why: "Silky miso salmon complements the hot honey spice without competing." },
        { item_name: "Kale Caesar (No Protein Add-On)", role: "Crisp Table Greens", why: "Split as a shared side salad for crunch and bright lemon acidity." }
      ]
    }
  },
  cava: {
    restaurant_name: "Cava (SoHo)",
    rip_off_roast: "$7.50 for 6g of protein — delicious, salty, and financially reckless.",
    items: [
      { name: "Double Grilled Chicken + Black Lentils Bowl", price_usd: 16.45, protein_g: 68, calories: 630, category: "Bowl", flavor_profile: "Herb-grilled, earthy", note: "Lentils add 12g bonus protein + fiber for free." },
      { name: "Harissa Honey Chicken + SuperGreens Bowl", price_usd: 15.25, protein_g: 52, calories: 590, category: "Bowl", flavor_profile: "Sweet-heat, zesty", note: "Tzatziki cools the harissa heat cleanly." },
      { name: "Braised Lamb + Chicken Half-and-Half Bowl", price_usd: 16.85, protein_g: 55, calories: 690, category: "Bowl", flavor_profile: "Spiced, rich", note: "Great flavor upgrade with solid protein." },
      { name: "Steak + Tzatziki Pita", price_usd: 15.95, protein_g: 44, calories: 740, category: "Pita", flavor_profile: "Charred, creamy", note: "Portable and filling." },
      { name: "Falafel Crunch Bowl", price_usd: 14.25, protein_g: 21, calories: 710, category: "Bowl", flavor_profile: "Crispy, herby", note: "High crunch, lower protein per dollar." },
      { name: "Pita Chips & Crazy Feta", price_usd: 7.5, protein_g: 6, calories: 480, category: "Side", flavor_profile: "Salty, tangy", note: "Elite snack, terrible macro math." }
    ],
    group_combo: {
      title: "SoHo Mediterranean Spread (3 People)",
      summary: "Mix grilled lean protein, spiced harissa heat, and cool dips so every bite hits a different note.",
      picks: [
        { item_name: "Double Grilled Chicken + Black Lentils Bowl", role: "Protein Heavyweight", why: "Clean 68g protein anchor with earthy lentils." },
        { item_name: "Harissa Honey Chicken + SuperGreens Bowl", role: "Sweet-Heat Accent", why: "Bright, spicy contrast against the mild herb chicken." },
        { item_name: "Pita Chips & Crazy Feta", role: "Shared Dipper", why: "Split across the group for salty, tangy crunch." }
      ]
    }
  },
  "nyc-deli": {
    restaurant_name: "NYC Corner Deli (Bodega)",
    rip_off_roast: "$13.00 for 7g of protein — your Manhattan rent is already high enough.",
    items: [
      { name: "Triple Egg White & Grilled Chicken Hero", price_usd: 10.5, protein_g: 58, calories: 540, category: "Sandwich", flavor_profile: "Savory, toasted", note: "Ask for hot sauce + spinach on whole wheat." },
      { name: "Double Turkey & Swiss on Whole Wheat", price_usd: 11.0, protein_g: 52, calories: 510, category: "Sandwich", flavor_profile: "Deli classic, crisp", note: "Mustard + pickles keep calories razor sharp." },
      { name: "Chopped Cheese (Lean Beef, Light Mayo)", price_usd: 9.5, protein_g: 41, calories: 690, category: "Sandwich", flavor_profile: "Griddled, rich", note: "NYC icon with surprisingly decent g/$." },
      { name: "Bacon Egg & Cheese on Roll", price_usd: 6.5, protein_g: 22, calories: 520, category: "Breakfast", flavor_profile: "Salty, melty", note: "Add an extra egg for +6g protein for $1." },
      { name: "Tuna Salad Wrap", price_usd: 10.25, protein_g: 38, calories: 610, category: "Wrap", flavor_profile: "Creamy, savory", note: "Solid protein, watch the mayo scoop." },
      { name: "Avocado Toast on Sourdough", price_usd: 13.0, protein_g: 7, calories: 420, category: "Breakfast", flavor_profile: "Creamy, lemony", note: "Zero protein density unless you add 2 eggs." }
    ],
    group_combo: {
      title: "Bodega Run for Two (Half-and-Half)",
      summary: "Cut two contrasting heroes in half — one ultra-lean hot grill sandwich and one cold crisp deli classic.",
      picks: [
        { item_name: "Triple Egg White & Grilled Chicken Hero", role: "Hot Protein Anchor", why: "58g protein for $10.50 — unbeatable Manhattan math." },
        { item_name: "Double Turkey & Swiss on Whole Wheat", role: "Cold & Crisp Contrast", why: "Cool deli turkey + crunchy lettuce & pickles balances the warm hero." }
      ]
    }
  }
};

function enrichAndRank(rawItems: RawMenuItem[]): {
  items: AnalyzedItem[];
  winner: AnalyzedItem;
  rip_off: AnalyzedItem;
} {
  const cleaned = rawItems
    .filter((i) => i && i.name && Number(i.price_usd) > 0 && Number(i.protein_g) >= 0)
    .map((i) => {
      const price = Number(i.price_usd);
      const protein = Number(i.protein_g);
      const calories = Math.max(Number(i.calories) || 100, 1);
      return {
        ...i,
        price_usd: Math.round(price * 100) / 100,
        protein_g: Math.round(protein),
        calories: Math.round(calories),
        protein_per_dollar: Math.round((protein / price) * 100) / 100,
        protein_per_100kcal: Math.round((protein / calories) * 1000) / 10,
      };
    });

  const sorted = [...cleaned].sort((a, b) => b.protein_per_dollar - a.protein_per_dollar);
  return {
    items: sorted,
    winner: sorted[0],
    rip_off: sorted[sorted.length - 1],
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const {
      mode = "menu",
      image_url,
      preset_id,
      group_size = 3,
      meal_price_usd,
    } = body as {
      mode?: "menu" | "food";
      image_url?: string;
      preset_id?: string;
      group_size?: number;
      meal_price_usd?: number;
    };

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // ===================== WORKFLOW 2: FOOD PIC ESTIMATOR =====================
    if (mode === "food") {
      if (preset_id === "cava-bowl-plate") {
        const price = Number(meal_price_usd) > 0 ? Number(meal_price_usd) : 15.25;
        const protein = 52;
        const calories = 660;
        const ppd = Math.round((protein / price) * 100) / 100;
        const p100 = Math.round((protein / calories) * 1000) / 10;

        const { data: insertedRow } = await supabase
          .from("scanned_menus")
          .insert({
            restaurant_name: "Food Pic · CAVA Bowl",
            best_item: "Harissa Honey Chicken + Greens & Grains Bowl",
            protein_g: protein,
            price_usd: price,
            image_url: image_url ?? null,
          })
          .select()
          .single();

        return new Response(
          JSON.stringify({
            mode: "food",
            dish_name: "Harissa Honey Chicken + Greens & Grains Bowl",
            restaurant_guess: "CAVA (NYC)",
            estimated_price_usd: price,
            protein_g: protein,
            calories,
            protein_per_dollar: ppd,
            protein_per_100kcal: p100,
            verdict:
              ppd >= 3.2
                ? "Strong NYC Value — solid lean protein density for under $16."
                : "Decent macros, slightly pricey per gram — double chicken boosts it over 4.2g/$.",
            components: [
              { name: "Harissa Honey Chicken (5 oz)", protein_g: 36, calories: 250 },
              { name: "Black Lentils + Basmati Rice", protein_g: 9, calories: 190 },
              { name: "Hummus + Crazy Feta + Tzatziki", protein_g: 6, calories: 160 },
              { name: "SuperGreens, Cucumber & Pickled Onion", protein_g: 1, calories: 60 },
            ],
            sweet_finish: {
              name: "Yasso Mint Chocolate Chip Greek Yogurt Bar",
              calories: 100,
              sugar_g: 11,
              why: "Cool mint + tangy yogurt neutralizes the spicy harissa heat in 100 kcal.",
            },
            leaderboard_row: insertedRow ?? null,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!image_url) {
        return new Response(
          JSON.stringify({ error: "Provide an image_url of your meal." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (!geminiKey) {
        return new Response(
          JSON.stringify({
            error: "Set GEMINI_API_KEY on Supabase Edge Functions to analyze custom food photos.",
          }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const imgRes = await fetch(image_url);
      if (!imgRes.ok) {
        return new Response(
          JSON.stringify({ error: `Could not fetch uploaded food image (${imgRes.status}).` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const mimeType = imgRes.headers.get("content-type")?.split(";")[0] || "image/png";
      const base64Image = encodeBase64(new Uint8Array(await imgRes.arrayBuffer()));
      const priceHint =
        Number(meal_price_usd) > 0
          ? `The user paid $${Number(meal_price_usd).toFixed(2)} USD.`
          : "Estimate a realistic NYC restaurant price in USD.";

      const foodPrompt = `You are a witty NYC nutrition & value analyst. Look at this photo of a meal/plate.
Identify the dish, break down its visible components (with protein_g and calories), estimate total protein_g, calories, and price in USD (${priceHint}).
Write a punchy 1-line verdict on the protein-per-dollar value, and recommend 1 complementary healthier sweet finish (under 180 kcal) that pairs with this meal's flavor profile.
Return ONLY valid JSON.`;

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: foodPrompt },
                  { inline_data: { mime_type: mimeType, data: base64Image } },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                required: [
                  "dish_name",
                  "restaurant_guess",
                  "estimated_price_usd",
                  "protein_g",
                  "calories",
                  "verdict",
                  "components",
                  "sweet_finish",
                ],
                properties: {
                  dish_name: { type: "STRING" },
                  restaurant_guess: { type: "STRING" },
                  estimated_price_usd: { type: "NUMBER" },
                  protein_g: { type: "NUMBER" },
                  calories: { type: "NUMBER" },
                  verdict: { type: "STRING" },
                  components: {
                    type: "ARRAY",
                    items: {
                      type: "OBJECT",
                      required: ["name", "protein_g", "calories"],
                      properties: {
                        name: { type: "STRING" },
                        protein_g: { type: "NUMBER" },
                        calories: { type: "NUMBER" },
                      },
                    },
                  },
                  sweet_finish: {
                    type: "OBJECT",
                    required: ["name", "calories", "sugar_g", "why"],
                    properties: {
                      name: { type: "STRING" },
                      calories: { type: "NUMBER" },
                      sugar_g: { type: "NUMBER" },
                      why: { type: "STRING" },
                    },
                  },
                },
              },
            },
          }),
        }
      );

      if (!geminiRes.ok) {
        const errText = await geminiRes.text();
        return new Response(
          JSON.stringify({ error: `Gemini Vision API error: ${errText}` }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const geminiJson = await geminiRes.json();
      const parsed = JSON.parse(geminiJson.candidates?.[0]?.content?.parts?.[0]?.text || "{}");
      const price = Number(meal_price_usd) > 0 ? Number(meal_price_usd) : Math.max(Number(parsed.estimated_price_usd) || 14, 1);
      const protein = Math.round(Number(parsed.protein_g) || 0);
      const calories = Math.max(Math.round(Number(parsed.calories) || 100), 1);
      const ppd = Math.round((protein / price) * 100) / 100;
      const p100 = Math.round((protein / calories) * 1000) / 10;

      const { data: insertedRow } = await supabase
        .from("scanned_menus")
        .insert({
          restaurant_name: `Food Pic · ${parsed.restaurant_guess || "NYC Spot"}`,
          best_item: parsed.dish_name || "Scanned Meal",
          protein_g: protein,
          price_usd: price,
          image_url,
        })
        .select()
        .single();

      return new Response(
        JSON.stringify({
          mode: "food",
          dish_name: parsed.dish_name,
          restaurant_guess: parsed.restaurant_guess,
          estimated_price_usd: price,
          protein_g: protein,
          calories,
          protein_per_dollar: ppd,
          protein_per_100kcal: p100,
          verdict: parsed.verdict,
          components: parsed.components || [],
          sweet_finish: parsed.sweet_finish || null,
          leaderboard_row: insertedRow ?? null,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let restaurantName = "";
    let rawItems: RawMenuItem[] = [];
    let ripOffRoast = "";
    let groupCombo: GroupCombo | null = null;
    let finalImageUrl: string | null = image_url ?? null;

    if (preset_id && PRESETS[preset_id]) {
      const preset = PRESETS[preset_id];
      restaurantName = preset.restaurant_name;
      rawItems = preset.items;
      ripOffRoast = preset.rip_off_roast;
      groupCombo = preset.group_combo;
    } else if (image_url) {
      if (geminiKey) {
        const imgRes = await fetch(image_url);
        if (!imgRes.ok) {
          return new Response(
            JSON.stringify({ error: `Could not fetch uploaded menu image (${imgRes.status}).` }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const mimeType = imgRes.headers.get("content-type")?.split(";")[0] || "image/png";
        const base64Image = encodeBase64(new Uint8Array(await imgRes.arrayBuffer()));

        const promptText = `You are a witty NYC nutrition & value analyst. Analyze this restaurant menu image.
Extract 3 to 12 real menu items with their visible prices in USD, realistic estimated protein_g (grams) and calories (kcal), category, short flavor_profile, and a short 1-line ordering note.
Also write a funny 1-line NYC-style roast of the worst protein-per-dollar item (rip_off_roast), and recommend a complementary group_combo of 2-3 dishes for ${group_size} people dining together that balance protein, flavor, and texture.
Return ONLY valid JSON matching the schema.`;

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: promptText },
                    { inline_data: { mime_type: mimeType, data: base64Image } },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.2,
                responseMimeType: "application/json",
                responseSchema: {
                  type: "OBJECT",
                  required: ["restaurant_name", "rip_off_roast", "items", "group_combo"],
                  properties: {
                    restaurant_name: { type: "STRING" },
                    rip_off_roast: { type: "STRING" },
                    items: {
                      type: "ARRAY",
                      items: {
                        type: "OBJECT",
                        required: ["name", "price_usd", "protein_g", "calories", "category", "flavor_profile", "note"],
                        properties: {
                          name: { type: "STRING" },
                          price_usd: { type: "NUMBER" },
                          protein_g: { type: "NUMBER" },
                          calories: { type: "NUMBER" },
                          category: { type: "STRING" },
                          flavor_profile: { type: "STRING" },
                          note: { type: "STRING" },
                        },
                      },
                    },
                    group_combo: {
                      type: "OBJECT",
                      required: ["title", "summary", "picks"],
                      properties: {
                        title: { type: "STRING" },
                        summary: { type: "STRING" },
                        picks: {
                          type: "ARRAY",
                          items: {
                            type: "OBJECT",
                            required: ["item_name", "role", "why"],
                            properties: {
                              item_name: { type: "STRING" },
                              role: { type: "STRING" },
                              why: { type: "STRING" },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            }),
          }
        );

        if (!geminiRes.ok) {
          const errText = await geminiRes.text();
          return new Response(
            JSON.stringify({ error: `Gemini Vision API error: ${errText}` }),
            { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const geminiJson = await geminiRes.json();
        const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          return new Response(
            JSON.stringify({ error: "Gemini returned an empty response." }),
            { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        const parsed = JSON.parse(rawText);
        restaurantName = parsed.restaurant_name || "Scanned Menu";
        rawItems = parsed.items || [];
        ripOffRoast = parsed.rip_off_roast || "Paying NYC rent prices for basically zero protein.";
        groupCombo = parsed.group_combo || null;
      } else if (openaiKey) {

      const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content:
                "You are a witty NYC nutrition & value analyst. Extract real menu items and their visible prices from the menu image. Estimate realistic protein (grams) and calories for each item. Also write a funny 1-line roast of the worst protein-per-dollar item, and recommend a complementary group combo of 2-3 dishes that balance protein, flavor, and texture for a group dining together.",
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Analyze this restaurant menu image. Extract 5 to 12 items with their prices in USD, realistic estimated protein_g and calories, and recommend a complementary group combo for ${group_size} people.`,
                },
                {
                  type: "image_url",
                  image_url: { url: image_url },
                },
              ],
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "menu_analysis",
              strict: true,
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["restaurant_name", "rip_off_roast", "items", "group_combo"],
                properties: {
                  restaurant_name: { type: "string" },
                  rip_off_roast: { type: "string" },
                  items: {
                    type: "array",
                    items: {
                      type: "object",
                      additionalProperties: false,
                      required: ["name", "price_usd", "protein_g", "calories", "category", "flavor_profile", "note"],
                      properties: {
                        name: { type: "string" },
                        price_usd: { type: "number" },
                        protein_g: { type: "number" },
                        calories: { type: "number" },
                        category: { type: "string" },
                        flavor_profile: { type: "string" },
                        note: { type: "string" },
                      },
                    },
                  },
                  group_combo: {
                    type: "object",
                    additionalProperties: false,
                    required: ["title", "summary", "picks"],
                    properties: {
                      title: { type: "string" },
                      summary: { type: "string" },
                      picks: {
                        type: "array",
                        items: {
                          type: "object",
                          additionalProperties: false,
                          required: ["item_name", "role", "why"],
                          properties: {
                            item_name: { type: "string" },
                            role: { type: "string" },
                            why: { type: "string" },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
      });

      if (!aiRes.ok) {
        const errText = await aiRes.text();
        return new Response(
          JSON.stringify({ error: `Vision API error: ${errText}` }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const aiJson = await aiRes.json();
      const parsed = JSON.parse(aiJson.choices[0].message.content);
      restaurantName = parsed.restaurant_name || "Scanned Menu";
      rawItems = parsed.items || [];
      ripOffRoast = parsed.rip_off_roast || "Paying NYC rent prices for basically zero protein.";
      groupCombo = parsed.group_combo || null;
      } else {
        return new Response(
          JSON.stringify({ error: "Missing GEMINI_API_KEY (or OPENAI_API_KEY) secret on Edge Function." }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else {
      return new Response(
        JSON.stringify({ error: "Provide either image_url or preset_id." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (rawItems.length === 0) {
      return new Response(
        JSON.stringify({ error: "Could not extract priced menu items from that image. Try a clearer menu photo." }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { items, winner, rip_off } = enrichAndRank(rawItems);

    // Insert winning item into scanned_menus to trigger Realtime NYC Leaderboard
    const { data: insertedRow, error: insertError } = await supabase
      .from("scanned_menus")
      .insert({
        restaurant_name: restaurantName,
        best_item: winner.name,
        protein_g: winner.protein_g,
        price_usd: winner.price_usd,
        rip_off_item: rip_off.name,
        rip_off_roast: ripOffRoast,
        image_url: finalImageUrl,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Insert error:", insertError.message);
    }

    return new Response(
      JSON.stringify({
        restaurant_name: restaurantName,
        winner,
        rip_off: { ...rip_off, roast: ripOffRoast },
        items,
        group_combo: groupCombo,
        leaderboard_row: insertedRow ?? null,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
