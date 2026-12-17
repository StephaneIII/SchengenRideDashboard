using SchengenRideAPI.Model;

namespace SchengenRideAPI.Services;

public interface IUserStatsService
{
    Task<IReadOnlyList<UserSummaryResponse>> GetUsersAsync(CancellationToken cancellationToken);
    Task<IReadOnlyList<CityVisitResponse>?> GetMostVisitedCitiesAsync(int userId, CancellationToken cancellationToken);
    Task<UserActivityResponse?> GetActivityAsync(int userId, CancellationToken cancellationToken);
}
