'use client';

import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  Database,
  IndianRupee,
  Plus,
  Search,
  Star,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import { getLastNDaysISOs } from '@/lib/analytics';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Modal,
  ProgressBar,
  Select,
} from '@/components/ui/primitives';
import { FoodCategory, FoodItem, FoodLogEntry, MealCategory, MealTemplate } from '@/types/fitness';

const MEAL_CATEGORIES: MealCategory[] = [
  'Breakfast',
  'Lunch',
  'Evening Snack',
  'Pre-workout',
  'Post-workout / Dinner',
  'Other',
];

type NutritionTab = 'log' | 'database' | 'templates' | 'affordability';

export default function NutritionPage() {
  const {
    todayISO,
    profile,
    foods,
    foodLogs,
    mealTemplates,
    groceryPrices,
    logFoodEntry,
    updateFoodLogEntry,
    deleteFoodLogEntry,
    logMealTemplate,
    addCustomFood,
    saveMealTemplate,
    deleteMealTemplate,
    updateGroceryPrice,
  } = useVagabond();

  const [tab, setTab] = useState<NutritionTab>('log');
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [stateFilter, setStateFilter] = useState<string>('All');

  // Modals
  const [addLogModal, setAddLogModal] = useState<MealCategory | null>(null);
  const [pickFoodId, setPickFoodId] = useState(foods[0]?.id ?? '');
  const [pickQty, setPickQty] = useState('1');

  const [customFoodOpen, setCustomFoodOpen] = useState(false);
  const [cfName, setCfName] = useState('');
  const [cfCat, setCfCat] = useState<FoodCategory>('Protein');
  const [cfState, setCfState] = useState<'raw' | 'cooked' | 'prepared' | 'whole'>('cooked');
  const [cfServingLabel, setCfServingLabel] = useState('100g cooked');
  const [cfGrams, setCfGrams] = useState('100');
  const [cfCal, setCfCal] = useState('');
  const [cfPro, setCfPro] = useState('');
  const [cfCarb, setCfCarb] = useState('');
  const [cfFat, setCfFat] = useState('');
  const [cfPrice, setCfPrice] = useState('');

  const [newTplOpen, setNewTplOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState<MealCategory>('Lunch');
  const [tplItems, setTplItems] = useState<{ foodId: string; quantity: number }[]>([
    { foodId: foods[0]?.id ?? '', quantity: 1 },
  ]);

  const foodMap = useMemo(() => new Map(foods.map((f) => [f.id, f])), [foods]);
  const priceMap = useMemo(() => new Map(groceryPrices.map((g) => [g.foodId, g.priceInr])), [groceryPrices]);

  const dayLogs = useMemo(
    () => foodLogs.filter((l) => l.date === selectedDate),
    [foodLogs, selectedDate]
  );

  const dayTotals = useMemo(
    () =>
      dayLogs.reduce(
        (acc, l) => ({
          calories: acc.calories + l.calories,
          protein: acc.protein + l.protein,
          carbs: acc.carbs + l.carbs,
          fat: acc.fat + l.fat,
          cost: acc.cost + (l.estimatedCostInr ?? 0),
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0, cost: 0 }
      ),
    [dayLogs]
  );

  const weeklyCost = useMemo(() => {
    const last7 = new Set(getLastNDaysISOs(7, new Date(`${todayISO}T00:00:00`)));
    return Math.round(
      foodLogs
        .filter((l) => last7.has(l.date))
        .reduce((sum, l) => sum + (l.estimatedCostInr ?? 0), 0)
    );
  }, [foodLogs, todayISO]);

  const filteredFoods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return foods.filter((f) => {
      if (categoryFilter !== 'All' && f.category !== categoryFilter) return false;
      if (stateFilter !== 'All' && f.state !== stateFilter) return false;
      if (q && !f.name.toLowerCase().includes(q) && !f.servingLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [foods, searchQuery, categoryFilter, stateFilter]);

  const computeTemplateMacros = (tpl: MealTemplate) => {
    return tpl.items.reduce(
      (acc, item) => {
        const food = foodMap.get(item.foodId);
        if (!food) return acc;
        const unitPrice = priceMap.get(food.id) ?? food.defaultUnitPriceInr ?? 0;
        return {
          calories: acc.calories + food.calories * item.quantity,
          protein: acc.protein + food.protein * item.quantity,
          carbs: acc.carbs + food.carbs * item.quantity,
          fat: acc.fat + food.fat * item.quantity,
          cost: acc.cost + unitPrice * item.quantity,
        };
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0, cost: 0 }
    );
  };

  // Previous logged dates for "Reuse previous meal"
  const previousLoggedDates = useMemo(() => {
    const set = new Set<string>();
    for (const l of foodLogs) {
      if (l.date !== selectedDate) set.add(l.date);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a)).slice(0, 5);
  }, [foodLogs, selectedDate]);

  const copyFromPreviousDate = async (sourceDate: string) => {
    const entries = foodLogs.filter((l) => l.date === sourceDate);
    for (const entry of entries) {
      await logFoodEntry({
        date: selectedDate,
        mealCategory: entry.mealCategory,
        foodId: entry.foodId,
        foodName: entry.foodName,
        quantity: entry.quantity,
        servingLabel: entry.servingLabel,
        calories: entry.calories,
        protein: entry.protein,
        carbs: entry.carbs,
        fat: entry.fat,
        estimatedCostInr: entry.estimatedCostInr,
      });
    }
  };

  const handleAddFoodToMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addLogModal) return;
    const food = foodMap.get(pickFoodId);
    const qty = parseFloat(pickQty);
    if (!food || isNaN(qty) || qty <= 0) return;
    const unitPrice = priceMap.get(food.id) ?? food.defaultUnitPriceInr;
    await logFoodEntry({
      date: selectedDate,
      mealCategory: addLogModal,
      foodId: food.id,
      foodName: food.name,
      quantity: qty,
      servingLabel: food.servingLabel,
      calories: Math.round(food.calories * qty * 10) / 10,
      protein: Math.round(food.protein * qty * 10) / 10,
      carbs: Math.round(food.carbs * qty * 10) / 10,
      fat: Math.round(food.fat * qty * 10) / 10,
      estimatedCostInr: unitPrice !== undefined ? Math.round(unitPrice * qty * 10) / 10 : undefined,
    });
    setAddLogModal(null);
  };

  const handleUpdateQty = async (entry: FoodLogEntry, newQty: number) => {
    if (isNaN(newQty) || newQty <= 0) return;
    const food = foodMap.get(entry.foodId);
    if (!food) return;
    const unitPrice = priceMap.get(food.id) ?? food.defaultUnitPriceInr;
    await updateFoodLogEntry({
      ...entry,
      quantity: newQty,
      calories: Math.round(food.calories * newQty * 10) / 10,
      protein: Math.round(food.protein * newQty * 10) / 10,
      carbs: Math.round(food.carbs * newQty * 10) / 10,
      fat: Math.round(food.fat * newQty * 10) / 10,
      estimatedCostInr: unitPrice !== undefined ? Math.round(unitPrice * newQty * 10) / 10 : undefined,
    });
  };

  const handleCreateCustomFood = async (e: React.FormEvent) => {
    e.preventDefault();
    const cal = parseFloat(cfCal);
    const pro = parseFloat(cfPro);
    const carb = parseFloat(cfCarb);
    const fat = parseFloat(cfFat);
    if (!cfName.trim() || [cal, pro, carb, fat].some((n) => isNaN(n) || n < 0)) return;
    const newFood: FoodItem = {
      id: `food-custom-${Date.now()}`,
      name: cfName.trim(),
      category: cfCat,
      servingLabel: cfServingLabel.trim() || '1 serving',
      servingGrams: Math.max(1, parseFloat(cfGrams) || 100),
      state: cfState,
      calories: cal,
      protein: pro,
      carbs: carb,
      fat,
      defaultUnitPriceInr: cfPrice ? Math.max(0, parseFloat(cfPrice) || 0) : undefined,
      priceUnitLabel: 'per serving',
      isCustom: true,
    };
    await addCustomFood(newFood);
    setPickFoodId(newFood.id);
    setCfName('');
    setCfCal('');
    setCfPro('');
    setCfCarb('');
    setCfFat('');
    setCfPrice('');
    setCustomFoodOpen(false);
  };

  const handleSaveCustomTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || tplItems.length === 0) return;
    const tpl: MealTemplate = {
      id: `tpl-${Date.now()}`,
      name: tplName.trim(),
      mealCategory: tplCategory,
      isDefault: false,
      isFavorite: true,
      items: tplItems.filter((i) => i.foodId && i.quantity > 0),
    };
    await saveMealTemplate(tpl);
    setTplName('');
    setNewTplOpen(false);
  };

  const saveMealCategoryAsTemplate = async (cat: MealCategory) => {
    const entries = dayLogs.filter((l) => l.mealCategory === cat);
    if (entries.length === 0) return;
    await saveMealTemplate({
      id: `tpl-saved-${Date.now()}`,
      name: `Saved ${cat} (${selectedDate})`,
      mealCategory: cat,
      isFavorite: true,
      items: entries.map((e) => ({ foodId: e.foodId, quantity: e.quantity })),
    });
    setTab('templates');
  };

  const proteinCostComparison = useMemo(() => {
    return foods
      .filter((f) => f.protein >= 3.5)
      .map((f) => {
        const price = priceMap.get(f.id) ?? f.defaultUnitPriceInr ?? 0;
        const costPer20gProtein = price > 0 ? Math.round(((price / f.protein) * 20) * 10) / 10 : null;
        return { food: f, price, costPer20gProtein };
      })
      .sort((a, b) => (a.costPer20gProtein ?? 9999) - (b.costPer20gProtein ?? 9999));
  }, [foods, priceMap]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Nutrition &amp; Budget Tracker</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Affordable Indian food database · Raw vs cooked clarity · Food-based protein
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            aria-label="Select nutrition date"
            className="w-40 h-9 text-xs"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <Button size="sm" variant="outline" onClick={() => setCustomFoodOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Custom Food
          </Button>
        </div>
      </div>

      {/* Macro Summary Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-secondary)]">
              Starting estimates ({profile.calorieTargetMin}–{profile.calorieTargetMax} kcal ·{' '}
              {profile.proteinTargetMin}–{profile.proteinTargetMax}g P) — editable in Settings
            </span>
            <Badge variant="emerald">
              Est. Day Cost: ₹{Math.round(dayTotals.cost)}
            </Badge>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold">Calories</span>
                <span className="tabular-nums">
                  {Math.round(dayTotals.calories)} / {profile.calorieTargetMax}
                </span>
              </div>
              <ProgressBar value={dayTotals.calories} max={profile.calorieTargetMax} />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-emerald-400">Protein</span>
                <span className="tabular-nums">
                  {Math.round(dayTotals.protein)}g / {profile.proteinTargetMin}–{profile.proteinTargetMax}g
                </span>
              </div>
              <ProgressBar
                value={dayTotals.protein}
                max={profile.proteinTargetMin}
                indicatorClassName="bg-emerald-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-amber-400">Carbs</span>
                <span className="tabular-nums">
                  {Math.round(dayTotals.carbs)}g / {profile.carbsTargetMax}g
                </span>
              </div>
              <ProgressBar
                value={dayTotals.carbs}
                max={profile.carbsTargetMax}
                indicatorClassName="bg-amber-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-violet-400">Fat</span>
                <span className="tabular-nums">
                  {Math.round(dayTotals.fat)}g / {profile.fatTargetMax}g
                </span>
              </div>
              <ProgressBar
                value={dayTotals.fat}
                max={profile.fatTargetMax}
                indicatorClassName="bg-violet-400"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sub-Tabs */}
      <div className="inline-flex flex-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 gap-1">
        {[
          { id: 'log', label: 'Daily Meals', icon: Utensils },
          { id: 'templates', label: 'Meal Templates', icon: Star },
          { id: 'database', label: `Indian Food DB (${foods.length})`, icon: Database },
          { id: 'affordability', label: 'Cost & Protein Value', icon: IndianRupee },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as NutritionTab)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-foreground)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DAILY MEALS */}
      {tab === 'log' && (
        <div className="space-y-4">
          {previousLoggedDates.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--text-muted)] inline-flex items-center gap-1">
                <Copy className="h-3.5 w-3.5" />
                Reuse previous day:
              </span>
              {previousLoggedDates.map((d) => (
                <Button key={d} size="sm" variant="outline" onClick={() => copyFromPreviousDate(d)}>
                  Copy {d}
                </Button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {MEAL_CATEGORIES.map((cat) => {
              const items = dayLogs.filter((l) => l.mealCategory === cat);
              const catTotals = items.reduce(
                (acc, i) => ({
                  cal: acc.cal + i.calories,
                  pro: acc.pro + i.protein,
                  carb: acc.carb + i.carbs,
                  fat: acc.fat + i.fat,
                }),
                { cal: 0, pro: 0, carb: 0, fat: 0 }
              );

              return (
                <Card key={cat}>
                  <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                    <div>
                      <CardTitle className="text-base">{cat}</CardTitle>
                      <CardDescription className="tabular-nums">
                        {Math.round(catTotals.cal)} kcal · {Math.round(catTotals.pro)}g P ·{' '}
                        {Math.round(catTotals.carb)}g C · {Math.round(catTotals.fat)}g F
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-1">
                      {items.length > 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Save meal as reusable template"
                          onClick={() => saveMealCategoryAsTemplate(cat)}
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setPickFoodId(foods[0]?.id ?? '');
                          setPickQty('1');
                          setAddLogModal(cat);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {items.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)] text-center">
                        No foods logged in {cat} yet.
                      </div>
                    ) : (
                      items.map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{entry.foodName}</div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {entry.servingLabel} · {Math.round(entry.calories)} kcal ·{' '}
                              <span className="text-emerald-400">{Math.round(entry.protein)}g P</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Input
                              type="number"
                              step="0.25"
                              min="0.25"
                              aria-label="Quantity"
                              className="h-8 w-16 text-center text-xs px-1"
                              value={entry.quantity}
                              onChange={(e) =>
                                handleUpdateQty(entry, parseFloat(e.target.value) || 0)
                              }
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteFoodLogEntry(entry.id)}
                              aria-label="Delete food log"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: MEAL TEMPLATES */}
      {tab === 'templates' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-secondary)]">
              Preconfigured Vagabond Indian meal templates. All macro totals are calculated dynamically from the food database.
            </p>
            <Button size="sm" onClick={() => setNewTplOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create Custom Meal Template
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mealTemplates.map((tpl) => {
              const totals = computeTemplateMacros(tpl);
              return (
                <Card key={tpl.id}>
                  <CardHeader className="flex flex-row items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="accent">{tpl.mealCategory}</Badge>
                        {tpl.isFavorite && <Badge variant="emerald">Saved</Badge>}
                      </div>
                      <CardTitle className="mt-1.5">{tpl.name}</CardTitle>
                      {tpl.description && <CardDescription>{tpl.description}</CardDescription>}
                    </div>
                    {!tpl.isDefault && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteMealTemplate(tpl.id)}
                        aria-label="Delete template"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-1 text-xs">
                      {tpl.items.map((item, idx) => {
                        const f = foodMap.get(item.foodId);
                        return (
                          <div key={idx} className="flex justify-between text-[var(--text-secondary)]">
                            <span>
                              {item.quantity} × {f?.name ?? item.foodId}
                            </span>
                            <span className="tabular-nums">
                              {f ? `${Math.round(f.calories * item.quantity)} kcal · ${(f.protein * item.quantity).toFixed(1)}g P` : ''}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-2.5 flex items-center justify-between text-xs font-medium tabular-nums">
                      <span>
                        Total: {Math.round(totals.calories)} kcal ·{' '}
                        <span className="text-emerald-400">{Math.round(totals.protein)}g P</span> ·{' '}
                        {Math.round(totals.carbs)}g C · {Math.round(totals.fat)}g F
                      </span>
                      <span>~₹{Math.round(totals.cost)}</span>
                    </div>
                    <Button
                      className="w-full"
                      size="sm"
                      onClick={async () => {
                        await logMealTemplate(tpl, selectedDate);
                        setTab('log');
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Log Entire Meal to {selectedDate}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: SEARCHABLE INDIAN FOOD DATABASE */}
      {tab === 'database' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-3" />
              <Input
                placeholder="Search roti, soy chunks, eggs, dal, sattu, paneer..."
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select
              className="sm:w-44"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              <option value="Protein">Protein</option>
              <option value="Dairy">Dairy</option>
              <option value="Carbohydrates">Carbohydrates</option>
              <option value="Vegetables & Fruits">Vegetables &amp; Fruits</option>
              <option value="Fats & Nuts">Fats &amp; Nuts</option>
              <option value="Snacks & Meals">Snacks &amp; Meals</option>
            </Select>
            <Select
              className="sm:w-36"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="All">Raw &amp; Cooked</option>
              <option value="raw">Raw Weight</option>
              <option value="cooked">Cooked Weight</option>
              <option value="prepared">Prepared</option>
              <option value="whole">Whole</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredFoods.map((f) => (
              <Card key={f.id}>
                <CardContent className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-semibold truncate">{f.name}</span>
                      <Badge variant={f.state === 'raw' ? 'warning' : 'outline'}>
                        {f.state}
                      </Badge>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {f.servingLabel}
                    </div>
                    <div className="text-xs mt-1 tabular-nums">
                      <span className="font-semibold">{f.calories} kcal</span> ·{' '}
                      <span className="text-emerald-400">{f.protein}g P</span> · {f.carbs}g C ·{' '}
                      {f.fat}g F
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setPickFoodId(f.id);
                      setPickQty('1');
                      setAddLogModal('Lunch');
                    }}
                  >
                    + Log
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: FOOD AFFORDABILITY & COST PER 20G PROTEIN */}
      {tab === 'affordability' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-[var(--text-muted)]">Selected Day Food Cost</div>
                <div className="text-2xl font-bold tabular-nums mt-1">
                  ₹{Math.round(dayTotals.cost)}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                  Calculated from your logged meals &amp; editable local prices
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-[var(--text-muted)]">7-Day Logged Expenditure</div>
                <div className="text-2xl font-bold tabular-nums mt-1">₹{weeklyCost}</div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                  Sum of logged food costs over past 7 days
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-[var(--text-muted)]">Protein Affordability Focus</div>
                <div className="text-sm font-semibold mt-1 text-emerald-400">
                  Soy Chunks · Eggs · Sattu · Dal · Curd
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                  No supplements needed — edit local market prices below
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Cost per 20g Protein Comparison</CardTitle>
              <CardDescription>
                Adjust local prices (₹ per serving) to match your city/market — cost per 20g protein updates live
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {proteinCostComparison.map(({ food, price, costPer20gProtein }) => (
                <div
                  key={food.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-semibold">{food.name}</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {food.servingLabel} · {food.protein}g protein · {food.calories} kcal
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 text-xs">
                      <span className="text-[var(--text-muted)]">₹/srv:</span>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        className="h-8 w-20 text-center px-1"
                        value={price}
                        onChange={(e) =>
                          updateGroceryPrice(food.id, Math.max(0, parseFloat(e.target.value) || 0))
                        }
                      />
                    </div>
                    <Badge variant={costPer20gProtein !== null && costPer20gProtein <= 22 ? 'emerald' : 'outline'}>
                      {costPer20gProtein !== null ? `₹${costPer20gProtein} / 20g P` : 'Set price'}
                    </Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal: Log Food into Meal Category */}
      <Modal
        open={Boolean(addLogModal)}
        onClose={() => setAddLogModal(null)}
        title={`Add Food to ${addLogModal ?? ''}`}
      >
        <form onSubmit={handleAddFoodToMeal} className="space-y-4">
          <div>
            <Label htmlFor="log-meal-cat">Meal Category</Label>
            <Select
              id="log-meal-cat"
              value={addLogModal ?? 'Breakfast'}
              onChange={(e) => setAddLogModal(e.target.value as MealCategory)}
            >
              {MEAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="log-food-item">Select Food</Label>
            <Select
              id="log-food-item"
              value={pickFoodId}
              onChange={(e) => setPickFoodId(e.target.value)}
            >
              {foods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.servingLabel} · {f.calories} kcal, {f.protein}g P)
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="log-food-qty">Quantity (servings)</Label>
            <Input
              id="log-food-qty"
              type="number"
              step="0.25"
              min="0.25"
              value={pickQty}
              onChange={(e) => setPickQty(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAddLogModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Log Food</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Create Custom Food */}
      <Modal
        open={customFoodOpen}
        onClose={() => setCustomFoodOpen(false)}
        title="Create Custom Food"
        description="Add a local dish, homemade meal, or specific brand"
      >
        <form onSubmit={handleCreateCustomFood} className="space-y-3">
          <div>
            <Label htmlFor="cf-name">Food Name</Label>
            <Input
              id="cf-name"
              placeholder="e.g., Homemade Egg Bhurji (3 eggs)"
              value={cfName}
              onChange={(e) => setCfName(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cf-cat">Category</Label>
              <Select
                id="cf-cat"
                value={cfCat}
                onChange={(e) => setCfCat(e.target.value as FoodCategory)}
              >
                <option value="Protein">Protein</option>
                <option value="Dairy">Dairy</option>
                <option value="Carbohydrates">Carbohydrates</option>
                <option value="Vegetables & Fruits">Vegetables &amp; Fruits</option>
                <option value="Fats & Nuts">Fats &amp; Nuts</option>
                <option value="Snacks & Meals">Snacks &amp; Meals</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="cf-state">Weight State</Label>
              <Select
                id="cf-state"
                value={cfState}
                onChange={(e) =>
                  setCfState(e.target.value as 'raw' | 'cooked' | 'prepared' | 'whole')
                }
              >
                <option value="cooked">Cooked</option>
                <option value="raw">Raw</option>
                <option value="prepared">Prepared</option>
                <option value="whole">Whole</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cf-srv">Serving Label</Label>
              <Input
                id="cf-srv"
                value={cfServingLabel}
                onChange={(e) => setCfServingLabel(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="cf-grams">Serving Grams</Label>
              <Input
                id="cf-grams"
                type="number"
                min="1"
                value={cfGrams}
                onChange={(e) => setCfGrams(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <Label htmlFor="cf-cal">Calories</Label>
              <Input
                id="cf-cal"
                type="number"
                step="0.1"
                min="0"
                value={cfCal}
                onChange={(e) => setCfCal(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="cf-pro">Protein (g)</Label>
              <Input
                id="cf-pro"
                type="number"
                step="0.1"
                min="0"
                value={cfPro}
                onChange={(e) => setCfPro(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="cf-carb">Carbs (g)</Label>
              <Input
                id="cf-carb"
                type="number"
                step="0.1"
                min="0"
                value={cfCarb}
                onChange={(e) => setCfCarb(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="cf-fat">Fat (g)</Label>
              <Input
                id="cf-fat"
                type="number"
                step="0.1"
                min="0"
                value={cfFat}
                onChange={(e) => setCfFat(e.target.value)}
                required
              />
            </div>
          </div>
          <div>
            <Label htmlFor="cf-price">Optional Local Price (₹ per serving)</Label>
            <Input
              id="cf-price"
              type="number"
              step="1"
              min="0"
              value={cfPrice}
              onChange={(e) => setCfPrice(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCustomFoodOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Food</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Create Meal Template */}
      <Modal
        open={newTplOpen}
        onClose={() => setNewTplOpen(false)}
        title="Create Custom Meal Template"
      >
        <form onSubmit={handleSaveCustomTemplate} className="space-y-3">
          <div>
            <Label htmlFor="tpl-name">Template Name</Label>
            <Input
              id="tpl-name"
              placeholder="e.g., Chicken & Rice Sunday Meal"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="tpl-cat">Meal Category</Label>
            <Select
              id="tpl-cat"
              value={tplCategory}
              onChange={(e) => setTplCategory(e.target.value as MealCategory)}
            >
              {MEAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Foods in Template</Label>
            {tplItems.map((item, idx) => (
              <div key={idx} className="flex gap-2">
                <Select
                  value={item.foodId}
                  onChange={(e) =>
                    setTplItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, foodId: e.target.value } : x))
                    )
                  }
                >
                  {foods.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </Select>
                <Input
                  type="number"
                  step="0.25"
                  min="0.25"
                  className="w-20 text-center"
                  value={item.quantity}
                  onChange={(e) =>
                    setTplItems((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, quantity: parseFloat(e.target.value) || 1 } : x
                      )
                    )
                  }
                />
              </div>
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setTplItems((prev) => [...prev, { foodId: foods[0]?.id ?? '', quantity: 1 }])
              }
            >
              + Add Another Food
            </Button>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setNewTplOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Template</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
