using Microsoft.AspNetCore.Mvc;
using SchengenRideAPI.Model;
using SchengenRideAPI.Services;

namespace SchengenRideAPI.Controller;

[ApiController]
[Route("api/[controller]")]
public sealed class KpisController(IKpiService kpiService) : ControllerBase
{
    /// <summary>Returns filtered dashboard KPIs and upcoming-route snapshots.</summary>
    [HttpGet("overview")]
    [ProducesResponseType(typeof(KpiOverviewResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<KpiOverviewResponse>> GetOverview(
        [FromQuery] DateTimeOffset? from,
        [FromQuery] DateTimeOffset? until,
        [FromQuery] int? cityId,
        [FromQuery] string? country,
        [FromQuery] bool internationalOnly,
        CancellationToken cancellationToken)
    {
        if (from.HasValue != until.HasValue)
        {
            return BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Both the start and end dates are required."
            });
        }

        if (from.HasValue && until.HasValue && from.Value >= until.Value)
        {
            return BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "The start date must be earlier than the end date."
            });
        }

        country = string.IsNullOrWhiteSpace(country) ? null : country.Trim();
        if ((cityId.HasValue && cityId.Value <= 0) || (cityId.HasValue && country is not null))
        {
            return BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Choose either a valid city or a country, not both."
            });
        }

        var filter = new KpiOverviewFilter(
            from?.LocalDateTime,
            until?.LocalDateTime,
            cityId,
            country,
            internationalOnly);
        return Ok(await kpiService.GetOverviewAsync(filter, cancellationToken));
    }

    /// <summary>Returns historical route booking counts grouped by departure month.</summary>
    [HttpGet("routeBookingHistory")]
    [ProducesResponseType(typeof(IReadOnlyList<MonthlyRouteBookingCounts>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<MonthlyRouteBookingCounts>>> GetRouteBookingHistory(
        CancellationToken cancellationToken)
    {
        return Ok(await kpiService.GetRouteBookingHistoryAsync(cancellationToken));
    }
}
