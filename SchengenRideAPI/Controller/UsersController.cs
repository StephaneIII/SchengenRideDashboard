using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using SchengenRideAPI.Model;
using SchengenRideAPI.Services;

namespace SchengenRideAPI.Controller;

[ApiController]
[Route("api/[controller]")]
public sealed class UsersController(IUserStatsService userStatsService) : ControllerBase
{
    /// <summary>Lists users available in the statistics dashboard.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<UserSummaryResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserSummaryResponse>>> GetUsers(CancellationToken cancellationToken)
    {
        return Ok(await userStatsService.GetUsersAsync(cancellationToken));
    }

    /// <summary>Returns cities on a user's completed driver or passenger routes.</summary>
    [HttpGet("{userId:int}/mostVisitedCities")]
    [ProducesResponseType(typeof(IReadOnlyList<CityVisitResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<CityVisitResponse>>> GetMostVisitedCities(
        [Range(1, int.MaxValue)] int userId, CancellationToken cancellationToken)
    {
        var cities = await userStatsService.GetMostVisitedCitiesAsync(userId, cancellationToken);
        return cities is null ? NotFound() : Ok(cities);
    }

    /// <summary>Returns a user's all-time activity and platform maxima for the radar chart.</summary>
    [HttpGet("{userId:int}/activity")]
    [ProducesResponseType(typeof(UserActivityResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserActivityResponse>> GetActivity(
        [Range(1, int.MaxValue)] int userId, CancellationToken cancellationToken)
    {
        var activity = await userStatsService.GetActivityAsync(userId, cancellationToken);
        return activity is null ? NotFound() : Ok(activity);
    }
}
