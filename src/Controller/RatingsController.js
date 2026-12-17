import GrafElement from '../Models/GrafElement.model.js';

export async function getRatingsAmount(signal) {
    const response = await fetch('/api/ratings/ratingsamount', { signal });
    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }
    const rows = await response.json();
    return rows
        .map((row) => new GrafElement(`${row.rating} ★`, row.amount))
        .sort((a, b) => a.name.localeCompare(b.name));
}
