import { useEffect, useRef } from 'react';
import {
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    Legend,
    LinearScale,
    Tooltip,
} from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Legend, Tooltip);

export default function StackedBarChart({ months, currentMonth }) {
    const canvasRef = useRef(null);

    useEffect(() => {
        const presentIndex = months.findIndex((month) => month.month === currentMonth);
        const presentLine = {
            id: 'presentLine',
            afterDatasetsDraw(chart) {
                if (presentIndex < 0) return;
                const { ctx, chartArea, scales } = chart;
                const x = scales.x.getPixelForValue(presentIndex);
                ctx.save();
                ctx.strokeStyle = '#172f3e';
                ctx.lineWidth = 1;
                ctx.setLineDash([5, 5]);
                ctx.beginPath();
                ctx.moveTo(x, chartArea.top);
                ctx.lineTo(x, chartArea.bottom);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.font = '12px system-ui, sans-serif';
                ctx.textBaseline = 'top';
                const text = 'Present';
                const width = ctx.measureText(text).width;
                const labelX = Math.min(x + 4, chartArea.right - width - 4);
                ctx.fillStyle = '#fff';
                ctx.fillRect(labelX - 2, chartArea.top, width + 4, 16);
                ctx.fillStyle = '#172f3e';
                ctx.fillText(text, labelX, chartArea.top + 2);
                ctx.restore();
            },
        };
        const chart = new Chart(canvasRef.current, {
            type: 'bar',
            data: {
                labels: months.map((month) => month.label),
                datasets: [
                    { label: 'Full', data: months.map((month) => month.full), backgroundColor: '#2b7c88' },
                    { label: 'Booked with room left', data: months.map((month) => month.bookedWithRoomLeft), backgroundColor: '#d39b59' },
                    { label: 'Not booked', data: months.map((month) => month.notBooked), backgroundColor: '#7b698b' },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: { stacked: true },
                    y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } },
                },
                plugins: { legend: { position: 'bottom' } },
            },
            plugins: [presentLine],
        });
        return () => chart.destroy();
    }, [months, currentMonth]);

    const description = months.map((month) =>
        `${month.label}${month.month === currentMonth ? ' (present)' : ''}: ${month.full} full, ${month.bookedWithRoomLeft} booked with room left, ${month.notBooked} not booked`,
    ).join('; ');

    return (
        <div className="route-history-chart">
            <canvas ref={canvasRef} role="img" aria-label={`Monthly route booking status: ${description}`} />
        </div>
    );
}