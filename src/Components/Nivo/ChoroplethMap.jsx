import { useEffect, useRef, useState } from 'react';
import { Choropleth } from '@nivo/geo';
import countryCodes from 'i18n-iso-countries';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-50m.json';
import { GetMostUsedCountries } from '../../Controller/RouteController.js';

const schengenCodes = [
    'AT', 'BE', 'BG', 'HR', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE',
    'GR', 'HU', 'IS', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT', 'NL',
    'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'CH',
];
const names = new Intl.DisplayNames(['en'], { type: 'region' });
const features = feature(worldAtlas, worldAtlas.objects.countries).features
    .map((item) => ({ ...item, id: countryCodes.numericToAlpha2(item.id) }))
    .filter((item) => schengenCodes.includes(item.id));
const missingFeatures = schengenCodes.filter((code) => !features.some((item) => item.id === code));
const colors = ['#c8d9d8', '#a7d2ce', '#73b0ad', '#347e83', '#174c59'];
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

function localInputValue(date) {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 16);
}

function initialRange() {
    const end = new Date();
    const start = new Date(end);
    const day = start.getDate();
    start.setDate(1);
    start.setMonth(start.getMonth() - 3);
    const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
    start.setDate(Math.min(day, lastDay));
    return { from: localInputValue(start), until: localInputValue(end) };
}

function MapTooltip({ feature: item }) {
    return (
        <div className="map-tooltip">
            <strong>{item.data.name}</strong>
            <span>{item.value} {item.value === 1 ? 'route' : 'routes'}</span>
        </div>
    );
}

function CountryMap({ countries }) {
    const containerRef = useRef(null);
    const [size, setSize] = useState(null);

    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => {
            setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
        });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    const byCode = new Map(countries.map((country) => [country.countryCode, country.value]));
    const data = schengenCodes
        .map((code) => ({ id: code, name: names.of(code), value: byCode.get(code) ?? 0 }))
        .sort((a, b) => a.name.localeCompare(b.name));
    const max = Math.max(0, ...data.map((country) => country.value));
    const scale = size ? Math.min(size.width * 0.65, size.height * 0.72) : 0;

    return (
        <div className="country-map-content">
            {missingFeatures.length > 0 && (
                <p role="alert">Map boundaries unavailable for: {missingFeatures.map((code) => names.of(code)).join(', ')}.</p>
            )}
            {max === 0 && <p>No routes found in the selected period.</p>}
            <div className="country-map-plot" ref={containerRef} role="img" aria-label="Map of route counts in Schengen countries. Use the country counts below for details.">
                {size && size.width > 0 && size.height > 0 && (
                    <Choropleth
                        width={size.width}
                        height={size.height}
                        features={features}
                        data={data}
                        domain={[0, Math.max(1, max)]}
                        colors={colors}
                        unknownColor="#e4ebeb"
                        label={(item) => item.data.name}
                        projectionType="mercator"
                        projectionScale={scale}
                        projectionTranslation={[0.5, 0.5 + 1.15 * scale / size.height]}
                        projectionRotation={[-15, 0, 0]}
                        borderWidth={0.7}
                        borderColor="#fff"
                        tooltip={MapTooltip}
                        role="presentation"
                    />
                )}
            </div>
            <div className="country-map-legend" aria-label={`Colour scale from 0 to ${max} routes`}>
                <span>0</span><span className="country-map-gradient" aria-hidden="true" /><span>{max} routes</span>
            </div>
            <details className="country-map-counts">
                <summary>View country counts</summary>
                <table>
                    <thead><tr><th scope="col">Country</th><th scope="col">Routes</th></tr></thead>
                    <tbody>
                        {data.map((country) => (
                            <tr key={country.id}><th scope="row">{country.name}</th><td>{country.value}</td></tr>
                        ))}
                    </tbody>
                </table>
            </details>
        </div>
    );
}

export default function ChoroplethMap() {
    const [range, setRange] = useState(initialRange);
    const [draft, setDraft] = useState(range);
    const [rangeError, setRangeError] = useState(null);
    const [result, setResult] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        GetMostUsedCountries(
            controller.signal,
            new Date(range.from).toISOString(),
            new Date(range.until).toISOString(),
        )
            .then((countries) => {
                if (!controller.signal.aborted) setResult({ range, countries, error: null });
            })
            .catch((error) => {
                if (!controller.signal.aborted && error.name !== 'AbortError') {
                    setResult({ range, countries: [], error: error.message });
                }
            });
        return () => controller.abort();
    }, [range]);

    function applyRange(event) {
        event.preventDefault();
        const from = new Date(draft.from);
        const until = new Date(draft.until);
        if (!draft.from || !draft.until || !Number.isFinite(from.getTime()) || !Number.isFinite(until.getTime()) || from >= until) {
            setRangeError('Choose a start time earlier than the end time.');
            return;
        }
        setRangeError(null);
        setRange({ ...draft });
    }

    const loading = !result || result.range !== range;
    return (
        <div className="country-map">
            <p>Routes departing in the selected period. Each route is counted once per Schengen country.</p>
            <form className="map-date-controls" onSubmit={applyRange} noValidate>
                <label>From
                    <input type="datetime-local" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} required />
                </label>
                <label>Until (exclusive)
                    <input type="datetime-local" value={draft.until} onChange={(event) => setDraft({ ...draft, until: event.target.value })} required />
                </label>
                <button type="submit">Apply dates</button>
            </form>
            {rangeError && <p role="alert">{rangeError}</p>}
            {loading && <p>Loading country map...</p>}
            {!loading && result.error && <p role="alert">Could not load country map: {result.error}</p>}
            {!loading && !result.error && (
                <>
                    <p className="map-applied-range">
                        Showing {dateFormat.format(new Date(range.from))} to {dateFormat.format(new Date(range.until))}
                        {' '}(end exclusive, local time).
                    </p>
                    <CountryMap countries={result.countries} />
                </>
            )}
        </div>
    );
}