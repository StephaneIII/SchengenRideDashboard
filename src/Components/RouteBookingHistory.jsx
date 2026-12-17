import { useEffect, useState } from 'react';
import { GetRouteBookingHistory } from '../Controller/KpiController.js';
import RouteBookingHistoryLineChart from './Rechart/LineChart.jsx';
import StackedBarChart from './Chart.js/StackedBarChart.jsx';

const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit' });

function monthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function fillMissingMonths(months, today) {
    if (months.length === 0) return [];

    const countsByMonth = new Map(months.map((month) => [month.month, month]));
    const [firstYear, firstMonth] = months[0].month.split('-').map(Number);
    const currentMonth = new Date(today);
    currentMonth.setDate(1);
    currentMonth.setHours(0, 0, 0, 0);
    const firstDataMonth = new Date(firstYear, firstMonth - 1, 1);
    const startMonth = currentMonth < firstDataMonth ? currentMonth : firstDataMonth;
    const [lastYear, lastMonth] = months[months.length - 1].month.split('-').map(Number);
    const lastDataMonth = new Date(lastYear, lastMonth - 1, 1);
    const endMonth = currentMonth > lastDataMonth ? currentMonth : lastDataMonth;

    const points = [];
    for (const date = new Date(startMonth); date <= endMonth; date.setMonth(date.getMonth() + 1)) {
        const key = monthKey(date);
        const month = countsByMonth.get(key);
        points.push({
            month: key,
            label: monthFormat.format(date),
            full: month?.full ?? 0,
            bookedWithRoomLeft: month?.bookedWithRoomLeft ?? 0,
            notBooked: month?.notBooked ?? 0,
        });
    }
    return points;
}

export default function RouteBookingHistory() {
    const [chartType, setChartType] = useState('line');
    const [result, setResult] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        GetRouteBookingHistory(controller.signal)
            .then((months) => {
                if (!controller.signal.aborted) {
                    const today = new Date();
                    setResult({ months: fillMissingMonths(months, today), currentMonth: monthKey(today), error: null });
                }
            })
            .catch((error) => {
                if (!controller.signal.aborted && error.name !== 'AbortError') {
                    setResult({ months: [], error: error.message });
                }
            });
        return () => controller.abort();
    }, []);

    return (
        <>
            <label className="route-history-selector">
                Chart type
                <select value={chartType} onChange={(event) => setChartType(event.target.value)}>
                    <option value="line">Line chart</option>
                    <option value="stacked-bar">Stacked bar chart</option>
                </select>
            </label>
            {!result ? <p>Loading route history...</p>
                : result.error ? <p role="alert">Could not load route history: {result.error}</p>
                    : result.months.length === 0 ? <p>No route history found.</p>
                        : chartType === 'line'
                            ? <RouteBookingHistoryLineChart months={result.months} currentMonth={result.currentMonth} />
                            : <StackedBarChart months={result.months} currentMonth={result.currentMonth} />}
        </>
    );
}
