import { useEffect, useRef, useState } from 'react';
import { ArcElement, Chart, DoughnutController, Tooltip } from 'chart.js';
import { getReadableChartData } from './donutChartData.js';

Chart.register(ArcElement, DoughnutController, Tooltip);

const colors = ['#2b7c88', '#102f43', '#6ba6a8', '#d39b59', '#7b698b', '#a65353'];

const percentageLabels = {
    id: 'percentageLabels',
    afterDatasetsDraw(chart) {
        const values = chart.data.datasets[0].data;
        const total = values.reduce(
            (sum, value, index) => sum + (chart.getDataVisibility(index) ? value : 0),
            0,
        );
        const { ctx } = chart;

        ctx.save();
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fff';
        ctx.fillStyle = '#172f3e';
        chart.getDatasetMeta(0).data.forEach((arc, index) => {
            if (!chart.getDataVisibility(index) || total === 0) return;
            const percent = values[index] / total;
            if (percent < 0.08) return;
            const { x, y } = arc.getCenterPoint();
            const label = `${Math.round(percent * 100)}%`;
            ctx.strokeText(label, x, y);
            ctx.fillText(label, x, y);
        });
        ctx.restore();
    },
};

function DonutCanvas({ items, dataLabel, valueLabel }) {
    const canvasRef = useRef(null);
    const chartRef = useRef(null);
    const [hiddenItems, setHiddenItems] = useState(new Set());

    useEffect(() => {
        const chart = new Chart(canvasRef.current, {
            type: 'doughnut',
            data: {
                labels: items.map((item) => item.name),
                datasets: [{
                    data: items.map((item) => item.value),
                    backgroundColor: items.map((_, index) => colors[index % colors.length]),
                    borderWidth: 0,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62.5%',
                radius: '80%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#fff',
                        titleColor: '#172f3e',
                        bodyColor: '#46545a',
                        borderColor: '#c6d2d5',
                        borderWidth: 1,
                        padding: 10,
                        displayColors: false,
                        callbacks: {
                            label: (context) => `${context.formattedValue} ${valueLabel}`,
                        },
                    },
                },
            },
            plugins: [percentageLabels],
        });
        chartRef.current = chart;
        setHiddenItems(new Set());

        return () => {
            chart.destroy();
            chartRef.current = null;
        };
    }, [items, valueLabel]);

    const toggleItem = (index) => {
        const chart = chartRef.current;
        if (!chart) return;
        chart.toggleDataVisibility(index);
        chart.update();
        setHiddenItems((previous) => {
            const next = new Set(previous);
            if (next.has(index)) {
                next.delete(index);
            } else {
                next.add(index);
            }
            return next;
        });
    };

    const description = items.map((item) => `${item.name}: ${item.value} ${valueLabel}`).join(', ');
    return (
        <div className="donut-chart">
            <div className="donut-plot">
                <canvas ref={canvasRef} role="img" aria-label={`${dataLabel}: ${description}`} />
            </div>
            <ul className="donut-legend" aria-label={`${dataLabel} legend`}>
                {items.map((item, index) => (
                    <li key={`${item.name}-${index}`}>
                        <button
                            type="button"
                            className="donut-legend-toggle"
                            aria-pressed={!hiddenItems.has(index)}
                            onClick={() => toggleItem(index)}
                        >
                            <span className="donut-legend-marker" aria-hidden="true" style={{ backgroundColor: colors[index % colors.length] }} />
                            {item.name}
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function DonutChart({ loadData, dataLabel, valueLabel }) {
    const [result, setResult] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        loadData(controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) setResult({ loadData, items: data, error: null });
            })
            .catch((err) => {
                if (!controller.signal.aborted && err.name !== 'AbortError') {
                    setResult({ loadData, items: [], error: err.message });
                }
            });
        return () => controller.abort();
    }, [loadData]);

    if (!result || result.loadData !== loadData) return <p>Loading {dataLabel}...</p>;
    if (result.error) return <p role="alert">Could not load {dataLabel}: {result.error}</p>;

    const usedItems = result.items.filter((item) => item.value > 0);
    if (usedItems.length === 0) return <p>No {valueLabel} found.</p>;

    return <DonutCanvas items={getReadableChartData(usedItems)} dataLabel={dataLabel} valueLabel={valueLabel} />;
}