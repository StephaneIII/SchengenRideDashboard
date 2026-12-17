import { useEffect, useState } from 'react';
import { Bar, BarChart as RechartsBarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { getRatingsAmount } from '../../Controller/RatingsController.js';

export default function BarChart() {
    const [elements, setElements] = useState([]);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const controller = new AbortController();
        getRatingsAmount(controller.signal)
            .then(setElements)
            .catch((err) => {
                if (err.name !== 'AbortError') setError(err.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, []);

    if (loading) return <p>Loading ratings...</p>;
    if (error) return <p role="alert">Could not load ratings: {error}</p>;
    if (elements.length === 0) return <p>No ratings found.</p>;

    return (
        <RechartsBarChart width={520} height={300} data={elements}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="value" name="Ratings" fill="#aa3bff" />
        </RechartsBarChart>
    );
}
