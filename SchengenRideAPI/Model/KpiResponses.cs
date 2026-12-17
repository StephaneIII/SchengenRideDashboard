namespace SchengenRideAPI.Model;

public sealed record KpiOverviewFilter(
    DateTime? From,
    DateTime? Until,
    int? CityId,
    string? Country,
    bool InternationalOnly);

/// <summary>Statistics for routes departing in a three-month period.</summary>
public sealed record KpiPeriodResponse(
    DateTimeOffset Start,
    DateTimeOffset End,
    double? SharedPassengerKilometres,
    double? EstimatedCo2SavedKg,
    long RoutesMissingDistance,
    long RoutesUnsupportedCo2Occupancy,
    decimal? AverageBookingPriceEur,
    long CompletedCarpools,
    long ActiveUsers,
    long RoutesDeparting);

/// <summary>Current and previous period statistics and upcoming-route snapshots.</summary>
public sealed record KpiOverviewResponse(
    KpiPeriodResponse Current,
    KpiPeriodResponse Previous,
    long FullyBookedUpcomingRoutes,
    long AvailableUpcomingSeats);

public sealed record MonthlyRouteBookingCounts(
    string Month,
    long Full,
    long BookedWithRoomLeft,
    long NotBooked);
