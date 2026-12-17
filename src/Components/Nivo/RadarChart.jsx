import { useEffect, useState } from 'react';
import { ResponsiveRadar } from '@nivo/radar';
import { GetUserActivity } from '../../Controller/UserController.js';
import { formatNumber, getActivityDimensions } from './activityRadarData.js';

function ActivityChart({ data }) {
    const dimensions = getActivityDimensions(data);
    const chartData = dimensions.filter((item) => item.score != null);

    return (
        <div className="activity-radar">
            <p>
                All-time activity. Counts and distance are shown as percentages of the highest
                user value on the platform; reliability is the percentage of resolved bookings completed.
                Unavailable dimensions are omitted from the chart.
            </p>
            {chartData.length >= 3 ? (
                <div className="activity-radar-plot">
                    <ResponsiveRadar
                        data={chartData}
                        keys={['score']}
                        indexBy="short"
                        maxValue={100}
                        margin={{ top: 45, right: 80, bottom: 45, left: 80 }}
                        gridLevels={5}
                        gridLabelOffset={16}
                        colors={['#2b7c88']}
                        fillOpacity={0.3}
                        borderWidth={2}
                        dotSize={8}
                        dotBorderWidth={1}
                        valueFormat={(value) => `${formatNumber(value)}%`}
                        sliceTooltip={({ index, data: values }) => (
                            <div className="map-tooltip">
                                <strong>{dimensions.find((item) => item.short === index)?.label}</strong>
                                <span>{values[0].formattedValue}</span>
                            </div>
                        )}
                        role="img"
                        ariaLabel="User activity radar chart. Detailed values are listed in the table below."
                    />
                </div>
            ) : (
                <p>Not enough available dimensions to draw a radar chart.</p>
            )}
            <div className="activity-radar-table">
                <table>
                    <thead><tr><th scope="col">Dimension</th><th scope="col">User value</th><th scope="col">Chart value</th></tr></thead>
                    <tbody>
                        {dimensions.map((item) => (
                            <tr key={item.label}>
                                <th scope="row">{item.label}</th>
                                <td>{item.value}</td>
                                <td>{item.score == null ? 'Unavailable' : `${formatNumber(item.score)}%`}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="activity-radar-note">
                Rides include completed routes as driver or confirmed passenger, counted once per route.
                Distance uses the full route and is unavailable if any completed route lacks distance.
                Published routes and bookings include all current statuses. Reliability excludes pending,
                rejected and future confirmed bookings; cancelled bookings count regardless of who cancelled.
                A percentage is unavailable when there are no resolved bookings or no platform activity for that measure.
            </p>
        </div>
    );
}

export default function RadarChart({ userId }) {
    const [result, setResult] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        GetUserActivity(userId, controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) setResult({ userId, data, error: null });
            })
            .catch((error) => {
                if (!controller.signal.aborted && error.name !== 'AbortError') {
                    setResult({ userId, data: null, error: error.message });
                }
            });
        return () => controller.abort();
    }, [userId]);

    if (!result || result.userId !== userId) return <p>Loading user activity...</p>;
    if (result.error) return <p role="alert">Could not load user activity: {result.error}</p>;
    return <ActivityChart data={result.data} />;
}