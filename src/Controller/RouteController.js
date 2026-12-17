import GrafElement from '../Models/GrafElement.model.js';

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

async function getMostUsedLocations(endpoint, mapRow, signal) {
    const response = await fetch(endpoint, { signal });
    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }
    const rows = await response.json();
    return rows.map(mapRow);
}

export function GetMostUsedCities(signal) {
    return getMostUsedLocations(
        '/api/route/mostUsedCities',
        (row) => new GrafElement(row.cityName, row.routeCount),
        signal,
    );
}

export async function GetCityFilterOptions(signal) {
    const response = await fetch('/api/route/mostUsedCities', { signal });
    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }
    const rows = await response.json();
    return rows.map((row) => ({
        id: row.cityId,
        name: row.cityName,
        countryCode: row.countryCode?.trim() || null,
    }));
}

export function GetUserMostVisitedCities(userId, signal) {
    return getMostUsedLocations(
        `/api/users/${encodeURIComponent(userId)}/mostVisitedCities`,
        (row) => new GrafElement(row.cityName, row.routeCount),
        signal,
    );
}

export function GetMostUsedCountries(signal, from, until) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (until) params.set('until', until);
    const query = params.toString();
    return getMostUsedLocations(
        `/api/route/mostUsedcountries${query ? `?${query}` : ''}`,
        (row) => {
            const countryCode = row.countryName.trim();
            return Object.assign(new GrafElement(countryNames.of(countryCode), row.routeCount), {
                countryCode,
            });
        },
        signal,
    );
}