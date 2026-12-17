using SchengenRideAPI.Helper;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Collections.Generic;
namespace SchengenRideAPI.Controller
{
    [ApiController]
    [Route("api/[controller]")]
    public class RouteController : ControllerBase
    {
        private string connectionString;

        public RouteController()
        {
            ConnectionStringGetter connectionStringGetter = new ConnectionStringGetter();
            connectionString = connectionStringGetter.GetConnectionString();
        }


        [HttpGet("mostUsedCities")]
        public IActionResult GetMostUsedCities()
        {
            List<object> locationRoutes = new List<object>();
            using (SqlConnection connection = new SqlConnection(connectionString))
            {
                connection.Open();
                string query = @"
                    WITH RouteCities AS (
                        SELECT RouteID, StartCityID AS CityID FROM Route
                        UNION
                        SELECT RouteID, EndCityID FROM Route
                        UNION
                        SELECT RouteID, CityID FROM Itinerary
                    )
                    SELECT c.CityID, c.CityName, c.Country, COUNT(rc.RouteID) AS RouteCount
                    FROM City c
                    LEFT JOIN RouteCities rc ON rc.CityID = c.CityID
                    GROUP BY c.CityID, c.CityName, c.Country
                    ORDER BY RouteCount DESC, c.CityName;
                ";
                using (SqlCommand command = new SqlCommand(query, connection))
                {
                    using (SqlDataReader reader = command.ExecuteReader())
                    {
                        while (reader.Read())
                        {
                            locationRoutes.Add(new
                            {
                                CityId = reader.GetInt32(0),
                                CityName = reader.GetString(1),
                                CountryCode = reader.IsDBNull(2) ? null : reader.GetString(2),
                                RouteCount = reader.GetInt32(3)
                            });
                        }
                    }
                }
            }
            return Ok(locationRoutes);
        }

        [HttpGet("mostUsedcountries")]
        public async Task<IActionResult> GetMostUsedCountries(
            [FromQuery] DateTimeOffset? from, [FromQuery] DateTimeOffset? until, CancellationToken cancellationToken)
        {
            if (from.HasValue && until.HasValue && from.Value >= until.Value)
            {
                return BadRequest(new ProblemDetails
                {
                    Status = StatusCodes.Status400BadRequest,
                    Title = "The start time must be earlier than the end time."
                });
            }

            List<object> locationRoutes = new List<object>();
            await using (SqlConnection connection = new SqlConnection(connectionString))
            {
                await connection.OpenAsync(cancellationToken);
                string query = @"
                    WITH RouteCities AS (
                        SELECT RouteID, StartCityID AS CityID FROM Route
                        UNION
                        SELECT RouteID, EndCityID FROM Route
                        UNION
                        SELECT RouteID, CityID FROM Itinerary
                    ),
                    FilteredRouteCities AS (
                        SELECT rc.RouteID, rc.CityID
                        FROM RouteCities rc
                        JOIN Route r ON r.RouteID = rc.RouteID
                        WHERE (@from IS NULL OR r.Departure >= @from)
                          AND (@until IS NULL OR r.Departure < @until)
                    )
                    SELECT c.Country AS CountryName, COUNT(DISTINCT rc.RouteID) AS RouteCount
                    FROM City c
                    LEFT JOIN FilteredRouteCities rc ON rc.CityID = c.CityID
                    WHERE c.Country IS NOT NULL AND LTRIM(RTRIM(c.Country)) <> ''
                    GROUP BY c.Country
                    ORDER BY RouteCount DESC, c.Country;
                ";
                await using (SqlCommand command = new SqlCommand(query, connection))
                {
                    command.Parameters.Add("@from", SqlDbType.DateTime2).Value =
                        from.HasValue ? from.Value.LocalDateTime : DBNull.Value;
                    command.Parameters.Add("@until", SqlDbType.DateTime2).Value =
                        until.HasValue ? until.Value.LocalDateTime : DBNull.Value;
                    await using (SqlDataReader reader = await command.ExecuteReaderAsync(cancellationToken))
                    {
                        while (await reader.ReadAsync(cancellationToken))
                        {
                            locationRoutes.Add(new
                            {
                                CountryName = reader.GetString(0),
                                RouteCount = reader.GetInt32(1)
                            });
                        }
                    }
                }
            }
            return Ok(locationRoutes);
        }

        
    }
}