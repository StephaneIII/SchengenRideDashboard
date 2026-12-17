import { useCallback, useEffect, useState } from 'react';
import DonutChart from './Chart.js/DonutChart.jsx';
import RadarChart from './Nivo/RadarChart.jsx';
import { GetUserMostVisitedCities } from '../Controller/RouteController.js';
import { GetUsers } from '../Controller/UserController.js';

function UserCityChart({ userId }) {
    const loadData = useCallback(
        (signal) => GetUserMostVisitedCities(userId, signal),
        [userId],
    );
    return <DonutChart loadData={loadData} dataLabel="cities" valueLabel="routes" />;
}

export default function UserStats() {
    const [result, setResult] = useState(null);
    const [userId, setUserId] = useState('');

    useEffect(() => {
        const controller = new AbortController();
        GetUsers(controller.signal)
            .then((users) => {
                if (!controller.signal.aborted) setResult({ users, error: null });
            })
            .catch((error) => {
                if (!controller.signal.aborted && error.name !== 'AbortError') {
                    setResult({ users: [], error: error.message });
                }
            });
        return () => controller.abort();
    }, []);

    return (
        <section className="dashboard-panel user-stats">
            <h1>Private</h1>
            <p className="privacy-notice">Prototype: anyone with access can view user statistics.</p>
            {!result && <p>Loading users...</p>}
            {result?.error && <p role="alert">Could not load users: {result.error}</p>}
            {result && !result.error && result.users.length === 0 && <p>No users found.</p>}
            {result && !result.error && result.users.length > 0 && (
                <>
                    <label className="user-selector">
                        <span>Select a user</span>
                        <select value={userId} onChange={(event) => setUserId(event.target.value)}>
                            <option value="">Choose a user</option>
                            {result.users.map((user) => (
                                <option key={user.userId} value={user.userId}>
                                    {user.userName} (ID: {user.userId})
                                </option>
                            ))}
                        </select>
                    </label>
                    {userId && (
                        <>
                            <h2>User activity</h2>
                            <RadarChart userId={userId} />
                            <h2>Most visited cities</h2>
                            <p>Completed routes as a driver or confirmed passenger, including all route stops.</p>
                            <UserCityChart userId={userId} />
                        </>
                    )}
                </>
            )}
        </section>
    );
}
