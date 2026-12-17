using System.Data;
using Microsoft.Data.SqlClient;
using SchengenRideAPI.Helper;
using SchengenRideAPI.Model;

namespace SchengenRideAPI.Services;

public sealed class UserStatsService : IUserStatsService
{
    private readonly string connectionString = new ConnectionStringGetter().GetConnectionString();

    public async Task<IReadOnlyList<UserSummaryResponse>> GetUsersAsync(CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = new SqlCommand(
            "SELECT UID, UserName FROM [User] ORDER BY UserName, UID", connection);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var users = new List<UserSummaryResponse>();
        while (await reader.ReadAsync(cancellationToken))
        {
            users.Add(new UserSummaryResponse(reader.GetInt32(0), reader.GetString(1)));
        }
        return users;
    }

    public async Task<IReadOnlyList<CityVisitResponse>?> GetMostVisitedCitiesAsync(
        int userId, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);

        await using var existsCommand = new SqlCommand(
            "SELECT COUNT(*) FROM [User] WHERE UID = @userId", connection);
        existsCommand.Parameters.Add("@userId", SqlDbType.Int).Value = userId;
        var userCount = (int)(await existsCommand.ExecuteScalarAsync(cancellationToken))!;
        if (userCount == 0) return null;

        const string query = @"
            WITH UserRoutes AS (
                SELECT RouteID FROM Route WHERE UID = @userId AND Status = 'Completed'
                UNION
                SELECT r.RouteID
                FROM Booking b
                JOIN Route r ON r.RouteID = b.RouteID
                WHERE b.PassengerID = @userId AND b.Status = 'Confirmed' AND r.Status = 'Completed'
            ),
            RouteCities AS (
                SELECT r.RouteID, r.StartCityID AS CityID FROM Route r JOIN UserRoutes ur ON ur.RouteID = r.RouteID
                UNION
                SELECT r.RouteID, r.EndCityID FROM Route r JOIN UserRoutes ur ON ur.RouteID = r.RouteID
                UNION
                SELECT i.RouteID, i.CityID FROM Itinerary i JOIN UserRoutes ur ON ur.RouteID = i.RouteID
            )
            SELECT c.CityName, COUNT(*) AS RouteCount
            FROM RouteCities rc
            JOIN City c ON c.CityID = rc.CityID
            GROUP BY c.CityID, c.CityName
            ORDER BY RouteCount DESC, c.CityName;";
        await using var command = new SqlCommand(query, connection);
        command.Parameters.Add("@userId", SqlDbType.Int).Value = userId;
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var cities = new List<CityVisitResponse>();
        while (await reader.ReadAsync(cancellationToken))
        {
            cities.Add(new CityVisitResponse(reader.GetString(0), reader.GetInt32(1)));
        }
        return cities;
    }

    public async Task<UserActivityResponse?> GetActivityAsync(int userId, CancellationToken cancellationToken)
    {
        const string query = @"
            WITH UserRoutes AS (
                SELECT UID AS UserId, RouteID, DistanceKm
                FROM Route WHERE Status = 'Completed'
                UNION
                SELECT b.PassengerID, r.RouteID, r.DistanceKm
                FROM Booking b JOIN Route r ON r.RouteID = b.RouteID
                WHERE b.Status = 'Confirmed' AND r.Status = 'Completed'
            ),
            RideTotals AS (
                SELECT UserId, COUNT_BIG(*) AS CompletedRides,
                    COUNT_BIG(CASE WHEN DistanceKm IS NULL THEN 1 END) AS MissingDistance,
                    SUM(DistanceKm) AS DistanceKm
                FROM UserRoutes GROUP BY UserId
            ),
            PublishedTotals AS (
                SELECT UID AS UserId, COUNT_BIG(*) AS RoutesPublished
                FROM Route GROUP BY UID
            ),
            BookingTotals AS (
                SELECT b.PassengerID AS UserId, COUNT_BIG(*) AS BookingsMade,
                    COUNT_BIG(CASE WHEN b.Status = 'Confirmed' AND r.Status = 'Completed' THEN 1 END) AS CompletedBookings,
                    COUNT_BIG(CASE WHEN b.Status = 'Cancelled' THEN 1 END) AS CancelledBookings
                FROM Booking b JOIN Route r ON r.RouteID = b.RouteID
                GROUP BY b.PassengerID
            ),
            ReviewsGiven AS (
                SELECT ReviewerID AS UserId, COUNT_BIG(*) AS Total FROM Review GROUP BY ReviewerID
            ),
            ReviewsReceived AS (
                SELECT ReviewedUserID AS UserId, COUNT_BIG(*) AS Total FROM Review GROUP BY ReviewedUserID
            ),
            UserMetrics AS (
                SELECT u.UID AS UserId, COALESCE(ride.CompletedRides, 0) AS CompletedRides,
                    COALESCE(p.RoutesPublished, 0) AS RoutesPublished,
                    COALESCE(b.BookingsMade, 0) AS BookingsMade,
                    CASE WHEN COALESCE(ride.MissingDistance, 0) > 0 THEN NULL
                         ELSE COALESCE(ride.DistanceKm, 0) END AS DistanceKm,
                    COALESCE(ride.MissingDistance, 0) AS MissingDistance,
                    COALESCE(g.Total, 0) AS ReviewsGiven,
                    COALESCE(rec.Total, 0) AS ReviewsReceived,
                    COALESCE(b.CompletedBookings, 0) AS CompletedBookings,
                    COALESCE(b.CancelledBookings, 0) AS CancelledBookings
                FROM [User] u
                LEFT JOIN RideTotals ride ON ride.UserId = u.UID
                LEFT JOIN PublishedTotals p ON p.UserId = u.UID
                LEFT JOIN BookingTotals b ON b.UserId = u.UID
                LEFT JOIN ReviewsGiven g ON g.UserId = u.UID
                LEFT JOIN ReviewsReceived rec ON rec.UserId = u.UID
            )
            SELECT u.CompletedRides, u.RoutesPublished, u.BookingsMade, u.DistanceKm, u.MissingDistance,
                   u.ReviewsGiven, u.ReviewsReceived, u.CompletedBookings, u.CancelledBookings,
                   maxima.CompletedRides, maxima.RoutesPublished, maxima.BookingsMade, maxima.DistanceKm,
                   maxima.CommunityEngagement
            FROM UserMetrics u
            CROSS JOIN (
                SELECT MAX(CompletedRides) AS CompletedRides, MAX(RoutesPublished) AS RoutesPublished,
                    MAX(BookingsMade) AS BookingsMade, MAX(DistanceKm) AS DistanceKm,
                    MAX(ReviewsGiven + ReviewsReceived) AS CommunityEngagement
                FROM UserMetrics
            ) maxima
            WHERE u.UserId = @userId;";

        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = new SqlCommand(query, connection);
        command.Parameters.Add("@userId", SqlDbType.Int).Value = userId;
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken)) return null;

        var activity = new UserActivityMetricsResponse(
            reader.GetInt64(0), reader.GetInt64(1), reader.GetInt64(2),
            reader.IsDBNull(3) ? null : reader.GetDecimal(3), reader.GetInt64(4),
            reader.GetInt64(5), reader.GetInt64(6), reader.GetInt64(7), reader.GetInt64(8));
        var maxima = new UserActivityMaximaResponse(
            reader.GetInt64(9), reader.GetInt64(10), reader.GetInt64(11),
            reader.IsDBNull(12) ? null : reader.GetDecimal(12), reader.GetInt64(13));
        return new UserActivityResponse(activity, maxima);
    }
}
