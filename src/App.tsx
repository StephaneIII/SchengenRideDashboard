import BarChart from "./Components/Rechart/BarChart.jsx";
import RouteBookingHistory from "./Components/RouteBookingHistory.jsx";
import DonutChart from "./Components/Chart.js/DonutChart.jsx";
import Header from "./Components/Header.jsx";
import UserStats from "./Components/UserStats.jsx";
import KpiOverview from "./Components/KpiOverview.jsx";
import ChoroplethMap from "./Components/Nivo/ChoroplethMap.jsx";
import {
  GetMostUsedCities,
  GetMostUsedCountries,
} from "./Controller/RouteController.js";
import "./App.css";

function App() {
  const view = new URLSearchParams(window.location.search).get("view");
  const isPrivateView = view === "private" || view === "user";
  const isGraphsView = view === "graphs" || view === "graph";
  const currentView = isPrivateView
    ? "private"
    : isGraphsView
      ? "graphs"
      : "home";

  return (
    <>
      <Header currentView={currentView} />
      {isPrivateView ? (
        <UserStats />
      ) : isGraphsView ? (
        <>
          <section className="dashboard-panel">
            <h1>Monthly route booking status</h1>
            <p>
              Routes are grouped by departure month; future months appear to the right
              of the Present line.
              Full routes have no seats left and at least one confirmed booking.
              Booked routes have confirmed bookings and seats remaining; not booked
              routes have no confirmed bookings. Categories reflect current route
              and booking records.
            </p>
            <RouteBookingHistory />
          </section>
          <section className="dashboard-panel">
            <h1>Ratings</h1>
            <p>Overall appreciation of all users as passengers or drivers.</p>
            <BarChart />
          </section>
          <div className="dashboard-row">
            <section className="dashboard-panel">
              <h1>Most used cities</h1>
              <p>
                Cities with the most activity, including departures, arrivals,
                and any stops along the way.
              </p>
              <DonutChart
                loadData={GetMostUsedCities}
                dataLabel="cities"
                valueLabel="routes"
              />
            </section>
            <section className="dashboard-panel">
              <h1>Most used countries</h1>
              <p>
                Countries with the most activity, including departures,
                arrivals, and any stops along the way.
              </p>
              <DonutChart
                loadData={GetMostUsedCountries}
                dataLabel="countries"
                valueLabel="routes"
              />
            </section>
          </div>
          <section className="dashboard-panel">
            <h1>Schengen route map</h1>
            <ChoroplethMap />
          </section>
        </>
      ) : (
        <KpiOverview />
      )}
    </>
  );
}

export default App;
