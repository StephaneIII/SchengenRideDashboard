using SchengenRideAPI.Helper;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using System.Collections.Generic;
namespace SchengenRideAPI.Controller
{
    [ApiController]
    [Route("api/[controller]")]
    public class RatingsController : ControllerBase
    {
        private string connectionString;

        public RatingsController()
        {
            ConnectionStringGetter connectionStringGetter = new ConnectionStringGetter();
            connectionString = connectionStringGetter.GetConnectionString();
        }


        [HttpGet("ratingsamount")]
        public IActionResult GetRatingsAmount()
        {
            using (SqlConnection connection = new SqlConnection(connectionString))
            {
                connection.Open();
                string query = "SELECT Rating, COUNT(*) as Amount FROM Review GROUP BY Rating ORDER BY Rating";
                using (SqlCommand command = new SqlCommand(query, connection))
                {
                    using (SqlDataReader reader = command.ExecuteReader())
                    {
                        var result = new List<object>();
                        while (reader.Read())
                        {
                            result.Add(new
                            {
                                Rating = reader["Rating"],
                                Amount = reader["Amount"]
                            });
                        }
                        return new JsonResult(result);
                    }
                }
            }
        }

    }



}