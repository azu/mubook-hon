export type MemoStockItem = {
    text: string;
    selectors: { start?: string; end?: string };
};

/**
 * Add a selected text to the memo stock
 * @param currentStock - Current memo stock array
 * @param selected - Selected text item to add
 * 同じテキストがすでにストックにある場合は追加しない（ストックボタンの連打で同じ内容が重複するのを防ぐ）
 * @returns New memo stock array with the selected item added, or unchanged if selected is invalid or already stocked
 */
export function addToMemoStock(
    currentStock: MemoStockItem[],
    selected: MemoStockItem | null | undefined
): MemoStockItem[] {
    if (!selected?.text) return currentStock;
    if (isStockedMemo(currentStock, selected)) return currentStock;
    return [...currentStock, selected];
}

/**
 * Check whether the same text is already in the memo stock
 */
export function isStockedMemo(currentStock: MemoStockItem[], selected: MemoStockItem | null | undefined): boolean {
    if (!selected?.text) return false;
    return currentStock.some((item) => item.text === selected.text);
}
