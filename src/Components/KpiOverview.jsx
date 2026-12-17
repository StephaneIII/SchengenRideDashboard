import { useEffect, useId, useRef, useState } from 'react';
import { GetKpiOverview } from '../Controller/KpiController.js';
import { GetCityFilterOptions, GetMostUsedCountries } from '../Controller/RouteController.js';

const numberFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const priceFormat = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' });
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

function localDateValue(date) {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 10);
}

function createDefaultFilters() {
    const until = new Date();
    const from = new Date(until);
    const fromDay = from.getDate();
    from.setDate(1);
    from.setMonth(from.getMonth() - 3);
    const finalDayOfPreviousMonth = new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate();
    from.setDate(Math.min(fromDay, finalDayOfPreviousMonth));
    return {
        from: localDateValue(from),
        until: localDateValue(until),
        cityId: '',
        country: '',
        internationalOnly: false,
    };
}

function comparison(current, previous) {
    if (current == null || previous == null) return 'Comparison unavailable';
    if (previous === 0) return current === 0 ? 'No change' : 'No percentage comparison (previous value was 0)';
    const change = (current - previous) / Math.abs(previous) * 100;
    if (Math.abs(change) < 0.05) return 'No change';
    return `${change > 0 ? '+' : ''}${numberFormat.format(change)}% vs preceding period`;
}

function KpiCard({ title, value, detail, note }) {
    return (
        <article className="kpi-card">
            <h3>{title}</h3>
            <p className="kpi-value">{value}</p>
            <p className="kpi-detail">{detail}</p>
            {note && <p className="kpi-note">{note}</p>}
        </article>
    );
}

function LocationDropdown({ label, value, options, search, onSearch, onSelect, disabled }) {
    const [open, setOpen] = useState(false);
    const searchRef = useRef(null);
    const triggerRef = useRef(null);
    const panelId = useId();
    const selected = options.find((option) => option.value === value);
    const plural = label === 'City' ? 'cities' : 'countries';
    const allLabel = `All ${plural}`;

    useEffect(() => {
        if (open) searchRef.current?.focus();
    }, [open]);

    function close() {
        setOpen(false);
        onSearch('');
    }

    function choose(value) {
        onSelect(value);
        close();
        triggerRef.current?.focus();
    }

    return (
        <div
            className="kpi-location-filter"
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) close();
            }}
            onKeyDown={(event) => {
                if (event.key === 'Escape' && open) {
                    event.preventDefault();
                    close();
                    triggerRef.current?.focus();
                }
            }}
        >
            <span>{label}</span>
            <div className="kpi-location-dropdown">
                <button
                    ref={triggerRef}
                    type="button"
                    className="kpi-location-trigger"
                    aria-label={`${label}: ${selected?.label || allLabel}`}
                    aria-expanded={open}
                    aria-controls={panelId}
                    disabled={disabled}
                    onClick={() => {
                        if (open) close();
                        else setOpen(true);
                    }}
                >
                    <span>{selected?.label || allLabel}</span>
                    <span aria-hidden="true">&#9662;</span>
                </button>
                {open && (
                    <div className="kpi-location-menu" id={panelId}>
                        <input
                            ref={searchRef}
                            type="search"
                            aria-label={`Search ${plural}`}
                            placeholder={`Search ${plural}...`}
                            value={search}
                            onChange={(event) => onSearch(event.target.value)}
                        />
                        <div className="kpi-location-options">
                            <button type="button" onClick={() => choose('')}>
                                {allLabel}
                            </button>
                            {options.map((option) => (
                                <button
                                    type="button"
                                    key={option.value}
                                    onClick={() => choose(option.value)}
                                >
                                    {option.label}
                                </button>
                            ))}
                            {options.length === 0 && <p>No matching {plural}</p>}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function KpiOverview() {
    const [filters, setFilters] = useState(createDefaultFilters);
    const [appliedFilters, setAppliedFilters] = useState(filters);
    const [result, setResult] = useState(null);
    const [filterError, setFilterError] = useState(null);
    const [options, setOptions] = useState({ cities: [], countries: [] });
    const [optionsLoading, setOptionsLoading] = useState(true);
    const [optionsError, setOptionsError] = useState(null);
    const [citySearch, setCitySearch] = useState('');
    const [countrySearch, setCountrySearch] = useState('');

    const cityMatches = options.cities.filter((city) =>
        `${city.name} ${city.countryCode ? countryNames.of(city.countryCode.trim()) : ''}`
            .toLowerCase()
            .includes(citySearch.trim().toLowerCase()),
    );
    const selectedCity = options.cities.find((city) => String(city.id) === filters.cityId);
    const visibleCities = selectedCity && !cityMatches.some((city) => city.id === selectedCity.id)
        ? [selectedCity, ...cityMatches]
        : cityMatches;
    const countryMatches = options.countries.filter((country) =>
        `${country.name} ${country.countryCode}`
            .toLowerCase()
            .includes(countrySearch.trim().toLowerCase()),
    );
    const selectedCountry = options.countries.find((country) => country.countryCode === filters.country);
    const visibleCountries = selectedCountry && !countryMatches.some(
        (country) => country.countryCode === selectedCountry.countryCode,
    )
        ? [selectedCountry, ...countryMatches]
        : countryMatches;

    useEffect(() => {
        const controller = new AbortController();
        setResult(null);
        GetKpiOverview(controller.signal, appliedFilters)
            .then((data) => {
                if (!controller.signal.aborted) setResult({ data, error: null });
            })
            .catch((error) => {
                if (!controller.signal.aborted && error.name !== 'AbortError') {
                    setResult({ data: null, error: error.message });
                }
            });
        return () => controller.abort();
    }, [appliedFilters]);

    useEffect(() => {
        const controller = new AbortController();
        Promise.all([
            GetCityFilterOptions(controller.signal),
            GetMostUsedCountries(controller.signal),
        ])
            .then(([cities, countries]) => {
                if (!controller.signal.aborted) {
                    setOptions({ cities, countries });
                    setOptionsLoading(false);
                }
            })
            .catch((error) => {
                if (!controller.signal.aborted && error.name !== 'AbortError') {
                    setOptionsError(error.message);
                    setOptionsLoading(false);
                }
            });
        return () => controller.abort();
    }, []);

    function applyFilters(event) {
        event.preventDefault();
        if (!filters.from || !filters.until || filters.from > filters.until) {
            setFilterError('Choose a valid date range with the start on or before the end.');
            return;
        }
        setFilterError(null);
        setAppliedFilters({ ...filters });
    }

    function selectCity(cityId) {
        setFilters((current) => ({ ...current, cityId, country: '' }));
        setCitySearch('');
        setCountrySearch('');
    }

    function selectCountry(country) {
        setFilters((current) => ({ ...current, country, cityId: '' }));
        setCitySearch('');
        setCountrySearch('');
    }

    return (
        <section className="kpi-section" aria-labelledby="kpi-heading">
            <h2 id="kpi-heading">Platform overview</h2>
            <form className="kpi-filters" onSubmit={applyFilters}>
                <label>
                    <span>From</span>
                    <input
                        type="date"
                        value={filters.from}
                        onChange={(event) => setFilters({ ...filters, from: event.target.value })}
                        required
                    />
                </label>
                <label>
                    <span>To</span>
                    <input
                        type="date"
                        value={filters.until}
                        onChange={(event) => setFilters({ ...filters, until: event.target.value })}
                        required
                    />
                </label>
                <LocationDropdown
                    label="City"
                    value={filters.cityId}
                    options={visibleCities.map((city) => ({
                        value: String(city.id),
                        label: city.countryCode
                            ? `${city.name}, ${countryNames.of(city.countryCode.trim())}`
                            : city.name,
                    }))}
                    search={citySearch}
                    onSearch={setCitySearch}
                    onSelect={selectCity}
                    disabled={optionsLoading || Boolean(filters.country)}
                />
                <LocationDropdown
                    label="Country"
                    value={filters.country}
                    options={visibleCountries.map((country) => ({
                        value: country.countryCode,
                        label: country.name,
                    }))}
                    search={countrySearch}
                    onSearch={setCountrySearch}
                    onSelect={selectCountry}
                    disabled={optionsLoading || Boolean(filters.cityId)}
                />
                <label className="kpi-international-filter">
                    <input
                        type="checkbox"
                        checked={filters.internationalOnly}
                        onChange={(event) => setFilters({ ...filters, internationalOnly: event.target.checked })}
                    />
                    <span>International trips only</span>
                </label>
                <button type="submit">Apply filters</button>
            </form>
            <p className="kpi-filter-help">
                Dates include both endpoints. Choose either a city or a country; a location matches the departure,
                arrival, or any stop. International trips visit at least two countries.
            </p>
            {filterError && <p role="alert">{filterError}</p>}
            {optionsError && <p role="alert">Could not load city/country filters: {optionsError}</p>}
            {!result && <p>Loading statistics...</p>}
            {result?.error && <p role="alert">Could not load statistics: {result.error}</p>}
            {result?.data && <KpiCards data={result.data} filters={appliedFilters} />}
        </section>
    );
}

function KpiCards({ data, filters }) {
    const { current, previous } = data;
    let distanceNote = current.routesMissingDistance > 0
        ? `Unavailable: distance is missing for ${numberFormat.format(current.routesMissingDistance)} completed carpool ${current.routesMissingDistance === 1 ? 'route' : 'routes'}.`
        : 'Completed routes with confirmed passengers; full route distance multiplied by booked seats.';
    if (previous.routesMissingDistance > 0) {
        distanceNote += ` Previous period is missing distance for ${numberFormat.format(previous.routesMissingDistance)} ${previous.routesMissingDistance === 1 ? 'route' : 'routes'}.`;
    }
    const co2Note = [
        'Estimate uses 85, 113, or 128 g CO₂ per person-km for routes with 2, 3, or 4 occupants (driver plus confirmed booked seats), assuming everyone travels the full route.',
        current.routesMissingDistance > 0
            ? `Unavailable because ${numberFormat.format(current.routesMissingDistance)} completed ${current.routesMissingDistance === 1 ? 'route is' : 'routes are'} missing distance.`
            : '',
        current.routesUnsupportedCo2Occupancy > 0
            ? `Unavailable because ${numberFormat.format(current.routesUnsupportedCo2Occupancy)} completed ${current.routesUnsupportedCo2Occupancy === 1 ? 'route has' : 'routes have'} an occupancy outside the supplied 2–4 person range.`
            : '',
        previous.routesMissingDistance > 0
            ? `Previous-period comparison unavailable because ${numberFormat.format(previous.routesMissingDistance)} completed ${previous.routesMissingDistance === 1 ? 'route is' : 'routes are'} missing distance.`
            : '',
        previous.routesUnsupportedCo2Occupancy > 0
            ? `Previous-period comparison unavailable because ${numberFormat.format(previous.routesUnsupportedCo2Occupancy)} completed ${previous.routesUnsupportedCo2Occupancy === 1 ? 'route has' : 'routes have'} an occupancy outside the supplied 2–4 person range.`
            : '',
    ].filter(Boolean).join(' ');

    return (
        <>
            <p className="kpi-period">
                {dateFormat.format(new Date(`${filters.from}T00:00:00`))}
                {' – '}
                {dateFormat.format(new Date(`${filters.until}T00:00:00`))}
                {' · '}Compared with the preceding range of the same length
            </p>
            <p className="kpi-period">Dates are shown in your local time. Route and booking statuses reflect current records.</p>
            <div className="kpi-grid">
                <KpiCard
                    title="Shared passenger-kilometres"
                    value={current.sharedPassengerKilometres == null
                        ? 'Unavailable'
                        : `${numberFormat.format(current.sharedPassengerKilometres)} km`}
                    detail={comparison(current.sharedPassengerKilometres, previous.sharedPassengerKilometres)}
                    note={distanceNote}
                />
                <KpiCard
                    title="Estimated CO₂ emissions avoided"
                    value={current.estimatedCo2SavedKg == null
                        ? 'Unavailable'
                        : `${numberFormat.format(current.estimatedCo2SavedKg)} kg CO₂`}
                    detail={comparison(current.estimatedCo2SavedKg, previous.estimatedCo2SavedKg)}
                    note={co2Note}
                />
                <KpiCard
                    title="Average booking price"
                    value={current.averageBookingPriceEur == null ? 'Unavailable' : priceFormat.format(current.averageBookingPriceEur)}
                    detail={comparison(current.averageBookingPriceEur, previous.averageBookingPriceEur)}
                    note="Confirmed bookings on completed routes."
                />
                <KpiCard
                    title="Completed carpools"
                    value={numberFormat.format(current.completedCarpools)}
                    detail={comparison(current.completedCarpools, previous.completedCarpools)}
                    note="Completed routes with at least one confirmed booking."
                />
                <KpiCard
                    title="Active users"
                    value={numberFormat.format(current.activeUsers)}
                    detail={comparison(current.activeUsers, previous.activeUsers)}
                    note="Unique drivers and confirmed passengers on routes departing in the selected range, across all route statuses."
                />
                <KpiCard
                    title="Routes departing"
                    value={numberFormat.format(current.routesDeparting)}
                    detail={comparison(current.routesDeparting, previous.routesDeparting)}
                    note="Based on departure date in the selected range; route creation dates are not recorded."
                />
                <KpiCard
                    title="Fully booked upcoming routes"
                    value={numberFormat.format(data.fullyBookedUpcomingRoutes)}
                    detail="Current snapshot"
                    note="City/country and international filters apply; the date range does not."
                />
                <KpiCard
                    title="Available upcoming seats"
                    value={numberFormat.format(data.availableUpcomingSeats)}
                    detail="Current snapshot"
                    note="City/country and international filters apply; the date range does not."
                />
            </div>
        </>
    );
}
