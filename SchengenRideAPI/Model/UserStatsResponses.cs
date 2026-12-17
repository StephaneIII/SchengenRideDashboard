namespace SchengenRideAPI.Model;

/// <summary>A user available for selection in the statistics dashboard.</summary>
public sealed record UserSummaryResponse(int UserId, string UserName);

/// <summary>A city and the number of completed routes on which it was visited.</summary>
public sealed record CityVisitResponse(string CityName, int RouteCount);

/// <summary>All-time activity for a user, including booking outcomes and incomplete distances.</summary>
public sealed record UserActivityMetricsResponse(
    long CompletedRides,
    long RoutesPublished,
    long BookingsMade,
    decimal? DistanceKm,
    long RoutesMissingDistance,
    long ReviewsGiven,
    long ReviewsReceived,
    long CompletedBookings,
    long CancelledBookings);

/// <summary>Highest all-time activity values among platform users.</summary>
public sealed record UserActivityMaximaResponse(
    long CompletedRides,
    long RoutesPublished,
    long BookingsMade,
    decimal? DistanceKm,
    long CommunityEngagement);

/// <summary>User activity and platform maxima for the activity radar chart.</summary>
public sealed record UserActivityResponse(
    UserActivityMetricsResponse Activity,
    UserActivityMaximaResponse Maxima);
