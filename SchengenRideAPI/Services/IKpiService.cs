using SchengenRideAPI.Model;

namespace SchengenRideAPI.Services;

public interface IKpiService
{
    Task<KpiOverviewResponse> GetOverviewAsync(
        KpiOverviewFilter filter, CancellationToken cancellationToken);
    Task<IReadOnlyList<MonthlyRouteBookingCounts>> GetRouteBookingHistoryAsync(
        CancellationToken cancellationToken);
}
