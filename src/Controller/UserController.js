export async function GetUsers(signal) {
    const response = await fetch('/api/users', { signal });
    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }

    return response.json();
}

export async function GetUserActivity(userId, signal) {
    const response = await fetch(`/api/users/${encodeURIComponent(userId)}/activity`, { signal });
    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }
    return response.json();
}
