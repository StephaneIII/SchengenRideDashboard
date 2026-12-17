using System.Data;
using Microsoft.Data.SqlClient;
using SchengenRideAPI.Helper;
using SchengenRideAPI.Model;

namespace SchengenRideAPI.Services;

public sealed class KpiService : IKpiService
{
    private const string RouteLocationCtes = @"
        WITH RouteCities AS (
            SELECT RouteID, StartCityID AS CityID FROM Route
            UNION
            SELECT RouteID, EndCityID FROM Route
            UNION
            SELECT RouteID, CityID FROM Itinerary
        ),
        RouteCountries AS (
            SELECT DISTINCT rc.RouteID, NULLIF(LTRIM(RTRIM(c.Country)), '') AS Country
            FROM RouteCities rc
            JOIN City c ON c.CityID = rc.CityID
            WHERE NULLIF(LTRIM(RTRIM(c.Country)), '') IS NOT NULL
        ),
        ";

    private const string RouteLocationFilters = @"
            (@cityId IS NULL OR EXISTS (
                SELECT 1 FROM RouteCities rc
                WHERE rc.RouteID = r.RouteID AND rc.CityID = @cityId
            ))
            AND (@country IS NULL OR EXISTS (
                SELECT 1 FROM RouteCountries rc
                WHERE rc.RouteID = r.RouteID AND rc.Country = @country
            ))
            AND (@internationalOnly = 0 OR EXISTS (
                SELECT 1 FROM RouteCountries rc
                WHERE rc.RouteID = r.RouteID
                GROUP BY rc.RouteID
                HAVING COUNT(*) > 1
            ))";

    private readonly string connectionString = new ConnectionStringGetter().GetConnectionString();

    public async Task<KpiOverviewResponse> GetOverviewAsync(
        KpiOverviewFilter filter, CancellationToken cancellationToken)
    {
        var end = filter.Until ?? DateTime.Now;
        var start = filter.From ?? end.AddMonths(-3);
        var previousStart = filter.From.HasValue && filter.Until.HasValue
            ? start.AddDays(-(end.Date - start.Date).Days)
            : start.AddMonths(-3);

        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);
        var current = await GetPeriodAsync(connection, start, end, filter, cancellationToken);
        var previous = await GetPeriodAsync(connection, previousStart, start, filter, cancellationToken);

        var snapshotQuery = RouteLocationCtes + @"
            FilteredRoutes AS (
                SELECT r.RouteID
                FROM Route r
                WHERE r.Status = 'Active' AND r.Departure >= @now
                  AND " + RouteLocationFilters + @"
            )
            SELECT
                COUNT_BIG(CASE WHEN r.AvailableSeats = 0 AND b.RouteID IS NOT NULL THEN 1 END),
                COALESCE(SUM(CONVERT(bigint, r.AvailableSeats)), 0)
            FROM Route r
            JOIN FilteredRoutes fr ON fr.RouteID = r.RouteID
            LEFT JOIN (
                SELECT DISTINCT RouteID FROM Booking WHERE Status = 'Confirmed'
            ) b ON b.RouteID = r.RouteID;";
        await using var command = new SqlCommand(snapshotQuery, connection);
        command.Parameters.Add("@now", SqlDbType.DateTime2).Value = DateTime.Now;
        AddLocationParameters(command, filter);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        await reader.ReadAsync(cancellationToken);
        return new KpiOverviewResponse(current, previous, reader.GetInt64(0), reader.GetInt64(1));
    }

    public async Task<IReadOnlyList<MonthlyRouteBookingCounts>> GetRouteBookingHistoryAsync(
        CancellationToken cancellationToken)
    {
        const string query = @"
            WITH ConfirmedRoutes AS (
                SELECT DISTINCT RouteID
                FROM Booking
                WHERE Status = 'Confirmed'
            )
            SELECT
                CONVERT(char(7), DATEFROMPARTS(YEAR(r.Departure), MONTH(r.Departure), 1), 126),
                COUNT_BIG(CASE
                    WHEN b.RouteID IS NOT NULL AND r.AvailableSeats = 0 THEN 1 END),
                COUNT_BIG(CASE
                    WHEN b.RouteID IS NOT NULL AND r.AvailableSeats > 0 THEN 1 END),
                COUNT_BIG(CASE
                    WHEN b.RouteID IS NULL THEN 1 END)
            FROM Route r
            LEFT JOIN ConfirmedRoutes b ON b.RouteID = r.RouteID
            GROUP BY DATEFROMPARTS(YEAR(r.Departure), MONTH(r.Departure), 1)
            ORDER BY DATEFROMPARTS(YEAR(r.Departure), MONTH(r.Departure), 1);";
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = new SqlCommand(query, connection);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);

        var months = new List<MonthlyRouteBookingCounts>();
        while (await reader.ReadAsync(cancellationToken))
        {
            months.Add(new MonthlyRouteBookingCounts(
                reader.GetString(0),
                reader.GetInt64(1),
                reader.GetInt64(2),
                reader.GetInt64(3)));
        }

        return months;
    }

    private static async Task<KpiPeriodResponse> GetPeriodAsync(
        SqlConnection connection,
        DateTime start,
        DateTime end,
        KpiOverviewFilter filter,
        CancellationToken cancellationToken)
    {
        var query = RouteLocationCtes + @"
            BookingTotals AS (
                SELECT RouteID, COUNT_BIG(*) AS BookingCount,
                    SUM(CONVERT(bigint, SeatsBooked)) AS SeatsBooked,
                    SUM(CONVERT(decimal(19, 2), PricePaid)) AS PricePaid
                FROM Booking
                WHERE Status = 'Confirmed'
                GROUP BY RouteID
            ),
            FilteredRoutes AS (
                SELECT r.RouteID
                FROM Route r
                WHERE r.Departure >= @start AND r.Departure < @end
                  AND " + RouteLocationFilters + @"
            )
            SELECT
                COUNT_BIG(r.RouteID),
                COALESCE(SUM(CONVERT(bigint, CASE
                    WHEN r.Status = 'Completed' AND b.BookingCount IS NOT NULL THEN 1 ELSE 0 END)), 0),
                COALESCE(SUM(CONVERT(bigint, CASE
                    WHEN r.Status = 'Completed' AND b.BookingCount IS NOT NULL AND r.DistanceKm IS NULL
                    THEN 1 ELSE 0 END)), 0),
                COALESCE(SUM(CASE
                    WHEN r.Status = 'Completed' AND b.BookingCount IS NOT NULL AND r.DistanceKm IS NOT NULL
                    THEN r.DistanceKm * CONVERT(float, b.SeatsBooked) ELSE CONVERT(float, 0) END), 0),
                COALESCE(SUM(CASE
                    WHEN r.Status = 'Completed' AND b.BookingCount IS NOT NULL
                    THEN b.PricePaid ELSE CONVERT(decimal(19, 2), 0) END), 0),
                COALESCE(SUM(CASE
                    WHEN r.Status = 'Completed' AND b.BookingCount IS NOT NULL
                    THEN b.BookingCount ELSE CONVERT(bigint, 0) END), 0),
                (
                    SELECT COUNT_BIG(DISTINCT activity.UserId)
                    FROM (
                        SELECT driver.UID AS UserId
                        FROM Route driver
                        JOIN FilteredRoutes fr ON fr.RouteID = driver.RouteID
                        UNION ALL
                        SELECT booking.PassengerID
                        FROM Booking booking
                        JOIN FilteredRoutes fr ON fr.RouteID = booking.RouteID
                        WHERE booking.Status = 'Confirmed'
                    ) activity
                ),
                COALESCE(SUM(CONVERT(bigint, CASE
                    WHEN r.Status = 'Completed' AND b.BookingCount IS NOT NULL
                        AND b.SeatsBooked NOT BETWEEN 1 AND 3 THEN 1 ELSE 0 END)), 0),
                COALESCE(SUM(CASE
                    WHEN r.Status = 'Completed' AND b.BookingCount IS NOT NULL
                        AND r.DistanceKm IS NOT NULL AND b.SeatsBooked BETWEEN 1 AND 3
                    THEN CONVERT(float, r.DistanceKm) * CONVERT(float, b.SeatsBooked + 1)
                        * CASE b.SeatsBooked
                            WHEN 1 THEN 85.0
                            WHEN 2 THEN 113.0
                            WHEN 3 THEN 128.0
                          END / 1000.0
                    ELSE CONVERT(float, 0) END), 0)
            FROM Route r
            JOIN FilteredRoutes fr ON fr.RouteID = r.RouteID
            LEFT JOIN BookingTotals b ON b.RouteID = r.RouteID;";
        await using var command = new SqlCommand(query, connection);
        command.Parameters.Add("@start", SqlDbType.DateTime2).Value = start;
        command.Parameters.Add("@end", SqlDbType.DateTime2).Value = end;
        AddLocationParameters(command, filter);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        await reader.ReadAsync(cancellationToken);
        var missingDistance = reader.GetInt64(2);
        var bookingCount = reader.GetInt64(5);
        var unsupportedCo2Occupancy = reader.GetInt64(7);
        return new KpiPeriodResponse(
            new DateTimeOffset(start),
            new DateTimeOffset(end),
            missingDistance == 0 ? reader.GetDouble(3) : null,
            missingDistance == 0 && unsupportedCo2Occupancy == 0 ? reader.GetDouble(8) : null,
            missingDistance,
            unsupportedCo2Occupancy,
            bookingCount == 0 ? null : reader.GetDecimal(4) / bookingCount,
            reader.GetInt64(1),
            reader.GetInt64(6),
            reader.GetInt64(0));
    }

    private static void AddLocationParameters(SqlCommand command, KpiOverviewFilter filter)
    {
        command.Parameters.Add("@cityId", SqlDbType.Int).Value =
            filter.CityId.HasValue ? filter.CityId.Value : DBNull.Value;
        command.Parameters.Add("@country", SqlDbType.NVarChar, 100).Value =
            filter.Country is null ? DBNull.Value : filter.Country;
        command.Parameters.Add("@internationalOnly", SqlDbType.Bit).Value = filter.InternationalOnly;
    }
}
