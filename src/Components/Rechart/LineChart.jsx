import {
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

export default function RouteBookingHistoryLineChart({ months, currentMonth }) {
    const currentMonthLabel = months.find((month) => month.month === currentMonth)?.label;
    return (
        <div className="route-history-chart">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={months} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" minTickGap={24} />
                    <YAxis allowDecimals={false} />
                    <ReferenceLine
                        x={currentMonthLabel}
                        stroke="#172f3e"
                        strokeDasharray="5 5"
                        label={{ value: 'Present', position: 'insideTopRight', fill: '#172f3e' }}
                    />
                    <Tooltip />
                    <Legend />
                    <Line
                        type="monotone"
                        dataKey="full"
                        name="Full"
                        stroke="#2b7c88"
                        strokeWidth={2}
                        dot={{ r: 2 }}
                        activeDot={{ r: 5 }}
                    />
                    <Line
                        type="monotone"
                        dataKey="bookedWithRoomLeft"
                        name="Booked with room left"
                        stroke="#d39b59"
                        strokeWidth={2}
                        dot={{ r: 2 }}
                        activeDot={{ r: 5 }}
                    />
                    <Line
                        type="monotone"
                        dataKey="notBooked"
                        name="Not booked"
                        stroke="#7b698b"
                        strokeWidth={2}
                        dot={{ r: 2 }}
                        activeDot={{ r: 5 }}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}
