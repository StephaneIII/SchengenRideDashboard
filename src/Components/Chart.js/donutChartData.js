export function getReadableChartData(items) {
    const sortedItems = [...items].sort((a, b) => b.value - a.value);
    const total = sortedItems.reduce((sum, item) => sum + item.value, 0);
    const visibleItems = [];
    let otherValue = 0;

    for (const item of sortedItems) {
        if (item.value * 100 < total * 2) {
            otherValue += item.value;
        } else {
            visibleItems.push(item);
        }
    }

    if (otherValue > 0) {
        visibleItems.push({ name: 'Other', value: otherValue });
    }

    return visibleItems;
}
