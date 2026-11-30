import type { Ingredient, Recipe } from '../Components/typeFile';
import { DEFAULT_PORTIONS, isStockTracked, scaleQuantity } from './recipeUtils';

const WEEK_KEY = "currentWeek";
const CHECKED_KEY = "shoppingChecked";
const EXTRAS_KEY = "shoppingExtras";

export type ShoppingItem = {
    id: string;
    name: string;
    unit: Ingredient["unit"];
    category: Ingredient["category"];
    toBuy: number;
};

export const buildShoppingItems = (recipes: Recipe[], stock: Ingredient[]): ShoppingItem[] => {
    let saved: unknown = null;
    try { saved = JSON.parse(localStorage.getItem(WEEK_KEY) ?? "null"); } catch { return []; }
    if (!Array.isArray(saved)) return [];

    const needed = new Map<string, number>();
    for (const entry of saved) {
        const name = typeof entry === "string" ? entry : (entry as { name?: unknown })?.name;
        const portions = Number((entry as { portions?: unknown })?.portions);
        const factor = (Number.isFinite(portions) && portions > 0 ? portions : DEFAULT_PORTIONS) / DEFAULT_PORTIONS;
        const recipe = recipes.find(item => item.recipeName === name);
        if (!recipe) continue;
        for (const line of recipe.ingredient) {
            needed.set(line.ingredientId, (needed.get(line.ingredientId) ?? 0) + scaleQuantity(line.quantity, factor));
        }
    }

    const items: ShoppingItem[] = [];
    needed.forEach((quantity, id) => {
        const ingredient = stock.find(item => item.id === id);
        if (!ingredient || !isStockTracked(ingredient)) return;
        const toBuy = Math.round(Math.max(quantity - ingredient.quantity, 0) * 10) / 10;
        if (toBuy > 0) items.push({ id, name: ingredient.name, unit: ingredient.unit, category: ingredient.category, toBuy });
    });
    return items;
};

export type ShoppingExtra = {
    id: string;
    text: string;
    done: boolean;
};

export const MAX_EXTRAS = 50;
export const MAX_EXTRA_LENGTH = 60;

export const loadExtras = (): ShoppingExtra[] => {
    try {
        const saved: unknown = JSON.parse(localStorage.getItem(EXTRAS_KEY) ?? "[]");
        if (!Array.isArray(saved)) return [];
        return saved
            .filter((entry): entry is ShoppingExtra => (
                typeof entry === "object" && entry !== null
                && typeof (entry as ShoppingExtra).id === "string"
                && typeof (entry as ShoppingExtra).text === "string"
                && typeof (entry as ShoppingExtra).done === "boolean"
            ))
            .slice(0, MAX_EXTRAS);
    } catch { return []; }
};

export const saveExtras = (extras: ShoppingExtra[]) => {
    try { localStorage.setItem(EXTRAS_KEY, JSON.stringify(extras)); } catch { return; }
};

export const loadChecked = (): string[] => {
    try {
        const saved: unknown = JSON.parse(localStorage.getItem(CHECKED_KEY) ?? "[]");
        return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
    } catch { return []; }
};

export const saveChecked = (ids: string[]) => {
    try { localStorage.setItem(CHECKED_KEY, JSON.stringify(ids)); } catch { return; }
};
