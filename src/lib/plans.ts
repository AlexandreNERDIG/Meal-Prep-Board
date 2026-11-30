export type Plan = "free" | "pro";

export type PlanLimits = {
    customRecipes: number;
    nutritionGoal: boolean;
};

export const PRICING = {
    monthly: 4.99,
    yearly: 40,
};

export const FREE_LIMITS: PlanLimits = {
    customRecipes: 10,
    nutritionGoal: false,
};

export const PRO_LIMITS: PlanLimits = {
    customRecipes: Infinity,
    nutritionGoal: true,
};

export const limitsFor = (plan: Plan): PlanLimits => plan === "pro" ? PRO_LIMITS : FREE_LIMITS;

export const yearlySavingPercent = (): number => Math.round((1 - PRICING.yearly / (PRICING.monthly * 12)) * 100);
