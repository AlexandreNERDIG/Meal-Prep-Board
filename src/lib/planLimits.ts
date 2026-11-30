import type { Recipe } from '../Components/typeFile';
import { STARTER_PACKS, starterRecipes } from './starterRecipes';

const starterNames = (): Set<string> => {
    const names = new Set<string>();
    for (const pack of STARTER_PACKS) {
        for (const recipe of starterRecipes(pack.code)) names.add(recipe.recipeName.trim().toLowerCase());
    }
    return names;
};

export const countCustomRecipes = (recipes: Recipe[]): number => {
    const starters = starterNames();
    return recipes.filter(recipe => !starters.has(recipe.recipeName.trim().toLowerCase())).length;
};
