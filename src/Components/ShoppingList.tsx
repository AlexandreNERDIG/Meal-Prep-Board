import { useState } from 'react';
import type { FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Printer, Share2, X } from 'react-feather';
import { useT } from '../i18n/LanguageProvider';
import type { Ingredient } from './typeFile';
import { INGREDIENT_CATEGORIES, categoryLabel, loadRecipes, unitLabel } from '../lib/recipeUtils';
import { MAX_EXTRAS, MAX_EXTRA_LENGTH, buildShoppingItems, loadChecked, loadExtras, saveChecked, saveExtras } from '../lib/shopping';
import type { ShoppingExtra, ShoppingItem } from '../lib/shopping';
import './ShoppingList.css';

const loadStock = (): Ingredient[] => {
    try {
        const saved: unknown = JSON.parse(localStorage.getItem("currentStockList") ?? "[]");
        return Array.isArray(saved) ? saved as Ingredient[] : [];
    } catch { return []; }
};

const newExtraId = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const ShoppingList = () => {
    const { t } = useT();
    const [items, setItems] = useState<ShoppingItem[]>(() => buildShoppingItems(loadRecipes(), loadStock()));
    const [checked, setChecked] = useState<string[]>(() => loadChecked());
    const [extras, setExtras] = useState<ShoppingExtra[]>(() => loadExtras());
    const [draft, setDraft] = useState("");

    const line = (item: ShoppingItem) => `${item.toBuy}${unitLabel(item.unit)} ${item.name}`;
    const validChecked = checked.filter(id => items.some(item => item.id === id));
    const doneExtras = extras.filter(extra => extra.done).length;

    const toggle = (id: string) => {
        const next = checked.includes(id) ? checked.filter(other => other !== id) : [...checked, id];
        setChecked(next);
        saveChecked(next);
    };

    const updateExtras = (next: ShoppingExtra[]) => {
        setExtras(next);
        saveExtras(next);
    };

    const addExtra = (event: FormEvent) => {
        event.preventDefault();
        const text = draft.trim().slice(0, MAX_EXTRA_LENGTH);
        if (!text) return;
        if (extras.length >= MAX_EXTRAS) {
            toast.error(t("shopping.extras.full"));
            return;
        }
        updateExtras([...extras, { id: newExtraId(), text, done: false }]);
        setDraft("");
    };

    const toggleExtra = (id: string) => updateExtras(extras.map(extra => extra.id === id ? { ...extra, done: !extra.done } : extra));
    const removeExtra = (id: string) => updateExtras(extras.filter(extra => extra.id !== id));
    const clearDoneExtras = () => updateExtras(extras.filter(extra => !extra.done));

    const markBought = () => {
        const stock = loadStock();
        const bought = items.filter(item => validChecked.includes(item.id));
        const updated = stock.map(ingredient => {
            const match = bought.find(item => item.id === ingredient.id);
            return match ? { ...ingredient, quantity: Math.round((ingredient.quantity + match.toBuy) * 10) / 10 } : ingredient;
        });
        localStorage.setItem("currentStockList", JSON.stringify(updated));
        const remaining = items.filter(item => !validChecked.includes(item.id));
        setItems(remaining);
        setChecked([]);
        saveChecked([]);
        toast.success(t("shopping.stockUpdated"));
    };

    const shareText = () => {
        const lines = [...items.map(line), ...extras.filter(extra => !extra.done).map(extra => extra.text)];
        return `${t("shopping.shareTitle")}\n${lines.map(entry => `• ${entry}`).join('\n')}`;
    };

    const share = async () => {
        const text = shareText();
        try {
            if (navigator.share) {
                await navigator.share({ text });
                return;
            }
            await navigator.clipboard.writeText(text);
            toast.success(t("shopping.copied"));
        } catch {
            toast.error(t("shopping.shareError"));
        }
    };

    return (
        <div className="globalShoppingSection">
            <div className="sectionHeader"><p>{t("page.shopping")}</p></div>

            {items.length === 0 && <p className="emptyHint">{t("shopping.empty")}</p>}

            {(items.length > 0 || extras.length > 0) && (
                <div className="shoppingActions">
                    <button type="button" className="fileBtn" onClick={() => void share()}><Share2 size={16} /> {t("shopping.share")}</button>
                    <button type="button" className="fileBtn" onClick={() => window.print()}><Printer size={16} /> {t("shopping.print")}</button>
                </div>
            )}

            {INGREDIENT_CATEGORIES.map(category => {
                const group = items.filter(item => item.category === category);
                if (group.length === 0) return null;
                return (
                    <div className="shoppingGroup" key={category}>
                        <h3>{categoryLabel(category)}</h3>
                        {group.map(item => (
                            <label className={`shoppingRow ${validChecked.includes(item.id) ? "done" : ""}`} key={item.id}>
                                <input type="checkbox" checked={validChecked.includes(item.id)} onChange={() => toggle(item.id)} />
                                <span>{line(item)}</span>
                            </label>
                        ))}
                    </div>
                );
            })}

            {items.length > 0 && (
                <div className="shoppingActions noPrint">
                    <button type="button" className="fileBtn" disabled={validChecked.length === 0} onClick={markBought}>
                        {t("shopping.bought", { count: validChecked.length })}
                    </button>
                </div>
            )}

            <div className="shoppingGroup">
                <h3>{t("shopping.extras.title")}</h3>
                <p className="extrasHint">{t("shopping.extras.hint")}</p>

                {extras.map(extra => (
                    <div className="extraItem" key={extra.id}>
                        <label className={`shoppingRow ${extra.done ? "done" : ""}`}>
                            <input type="checkbox" checked={extra.done} onChange={() => toggleExtra(extra.id)} />
                            <span>{extra.text}</span>
                        </label>
                        <button type="button" className="extraRemove" aria-label={t("shopping.extras.remove")} onClick={() => removeExtra(extra.id)}>
                            <X size={16} />
                        </button>
                    </div>
                ))}

                <form className="extrasForm" onSubmit={addExtra}>
                    <input
                        type="text"
                        value={draft}
                        maxLength={MAX_EXTRA_LENGTH}
                        placeholder={t("shopping.extras.placeholder")}
                        onChange={event => setDraft(event.target.value)}
                    />
                    <button type="submit" className="fileBtn" disabled={draft.trim() === ""}>{t("shopping.extras.add")}</button>
                </form>

                {doneExtras > 0 && (
                    <div className="shoppingActions noPrint">
                        <button type="button" className="fileBtn" onClick={clearDoneExtras}>
                            {t("shopping.extras.clearDone", { count: doneExtras })}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ShoppingList;
