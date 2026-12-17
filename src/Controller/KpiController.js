function nextDate(dateValue) {
    const [year, month, day] = dateValue.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

function dateTimeWithLocalOffset(dateValue) {
    const [year, month, day] = dateValue.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const offsetMinutes = -date.getTimezoneOffset();
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const hours = String(Math.floor(Math.abs(offsetMinutes) / 60)).padStart(2, '0');
    const minutes = String(Math.abs(offsetMinutes) % 60).padStart(2, '0');
    return `${dateValue}T00:00:00${sign}${hours}:${minutes}`;
}

export async function GetKpiOverview(signal, filters) {
    const params = new URLSearchParams({
        from: dateTimeWithLocalOffset(filters.from),
        until: dateTimeWithLocalOffset(nextDate(filters.until)),
        internationalOnly: String(filters.internationalOnly),
    });
    if (filters.cityId) params.set('cityId', filters.cityId);
    if (filters.country) params.set('country', filters.country);

    const response = await fetch(`/api/kpis/overview?${params}`, { signal });
    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }
    return response.json();
}

export async function GetRouteBookingHistory(signal) {
    const response = await fetch('/api/kpis/routeBookingHistory', { signal });
    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }
    return response.json();
}
