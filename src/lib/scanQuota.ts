const KEY = "barcodeScans";

type Quota = { month: string; count: number };

const currentMonth = (): string => new Date().toISOString().slice(0, 7);

const read = (): Quota => {
    try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as Partial<Quota>;
            if (parsed.month === currentMonth() && typeof parsed.count === "number" && parsed.count >= 0) {
                return { month: parsed.month, count: parsed.count };
            }
        }
    } catch { /* unreadable counter: start from zero */ }
    return { month: currentMonth(), count: 0 };
};

export const scansUsed = (): number => read().count;

export const registerScan = (): number => {
    const next = { month: currentMonth(), count: read().count + 1 };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    return next.count;
};
