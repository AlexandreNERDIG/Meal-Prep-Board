export type Plan = "free" | "pro";

export type PlanLimits = {
    customRecipes: number;
    nutritionGoal: boolean;
    pinnedRecipes: boolean;
    favoritesMode: boolean;
    weeklySummary: boolean;
    historyWeeks: number;
    barcodeScansPerMonth: number;
};

export const PRICING = {
    monthly: 4.99,
    yearly: 40,
};

export const FREE_LIMITS: PlanLimits = {
    customRecipes: 10,
    nutritionGoal: false,
    pinnedRecipes: false,
    favoritesMode: false,
    weeklySummary: false,
    historyWeeks: 4,
    barcodeScansPerMonth: 5,
};

export const PRO_LIMITS: PlanLimits = {
    customRecipes: Infinity,
    nutritionGoal: true,
    pinnedRecipes: true,
    favoritesMode: true,
    weeklySummary: true,
    historyWeeks: Infinity,
    barcodeScansPerMonth: Infinity,
};

export const limitsFor = (plan: Plan): PlanLimits => plan === "pro" ? PRO_LIMITS : FREE_LIMITS;

export const yearlySavingPercent = (): number => Math.round((1 - PRICING.yearly / (PRICING.monthly * 12)) * 100);
