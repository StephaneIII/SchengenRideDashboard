# Schengen Ride Dashboards

## Setup

### Requirements

- .NET 10 SDK.
- Node.js 20.19 or newer in the 20.x series, or 22.12 or newer, and npm.
- SQL Server and a tool that supports `GO` batches, such as SQL Server Management Studio.
- Permission to create a database and connect to it.

### 1. Create the database

Connect to SQL Server and run the [database creation query](#database-creation-query)
below. It creates a new, empty `SchengenRideDashboard` database; it does not
include cities, users, routes, bookings, or other data. Import suitable data
separately before expecting charts with results. The query requires a database
with that name not to already exist; it does not overwrite existing databases.

### 2. Configure the API

From the project root, copy the example configuration to both locations if they
do not already exist:

```powershell
if (-not (Test-Path .\appsettings.json)) {
    Copy-Item .\SchengenRideAPI\appsettings.Example.json .\appsettings.json
}
if (-not (Test-Path .\SchengenRideAPI\appsettings.json)) {
    Copy-Item .\SchengenRideAPI\appsettings.Example.json .\SchengenRideAPI\appsettings.json
}
```

In both files, set `ConnectionStrings:DefaultConnection` for your SQL Server.
The example uses Windows authentication, a local default SQL Server instance,
and the database created above. Change the server or database name as needed.
`TrustServerCertificate=True` is intended for local development; use a trusted
certificate for other environments. The API's connection-string helper reads
`appsettings.json` from its working directory, so keep both copies consistent
when running from the project root or API directory. It does not read the
connection string from environment variables or user secrets.

Local `appsettings` files are ignored by Git; do not commit credentials.
Git ignore rules do not remove files that were already tracked.

### 3. Run the application

In a terminal at the project root, start the API:

```powershell
dotnet run --project .\SchengenRideAPI\SchengenRideAPI.csproj --launch-profile http
```

In a second terminal at the project root, install the locked dependencies and
start the frontend:

```powershell
npm ci
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`). Vite proxies
`/api` to the API at `http://localhost:5206`; keep the HTTP launch profile or
adjust `vite.config.ts` if using a different API address. The development
OpenAPI document is at `http://localhost:5206/openapi/v1.json`.

To check the frontend build and lint:

```powershell
npm run build
npm run lint
```

## Database creation query

Run this in SQL Server Management Studio against a server where you have
permission to create databases. If you choose a different database name, change
it in both the `CREATE DATABASE` and `USE` statements and in the connection
strings. `GO` is a batch separator understood by SSMS and `sqlcmd`, not SQL.

```sql
USE [master];
GO
CREATE DATABASE [SchengenRideDashboard] COLLATE Danish_Norwegian_CI_AS;
GO
USE [SchengenRideDashboard];
GO

CREATE TABLE dbo.[User] (
    UID int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    UserName nvarchar(20) NOT NULL,
    Password nvarchar(64) NOT NULL,
    Email nvarchar(100) NOT NULL,
    Phone nvarchar(20) NULL,
    ProfilePictureURL nvarchar(200) NULL,
    Rating float NULL,
    JoinDate datetime NOT NULL DEFAULT (GETDATE())
);

CREATE TABLE dbo.City (
    CityID int NOT NULL PRIMARY KEY,
    CityName nvarchar(50) NOT NULL,
    CityXCoord float NOT NULL,
    CityYCoord float NOT NULL,
    Country char(2) NULL,
    GeoNameID int NULL,
    IsSelectable bit NOT NULL DEFAULT (0)
);
CREATE UNIQUE INDEX UX_City_GeoNameID ON dbo.City (GeoNameID)
    WHERE GeoNameID IS NOT NULL;

CREATE TABLE dbo.Vehicle (
    VehicleID int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    UID int NOT NULL,
    Brand nvarchar(50) NOT NULL,
    Model nvarchar(50) NOT NULL,
    Color nvarchar(30) NOT NULL,
    PlateNumber nvarchar(20) NOT NULL,
    ComfortLevel int NOT NULL,
    CONSTRAINT FK_Vehicle_User FOREIGN KEY (UID) REFERENCES dbo.[User](UID)
);

CREATE TABLE dbo.Route (
    RouteID int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    UID int NOT NULL,
    StartCityID int NOT NULL,
    EndCityID int NOT NULL,
    Departure datetime NOT NULL,
    Arrival datetime NULL,
    AvailableSeats int NOT NULL,
    PricePerSeat decimal(6,2) NOT NULL,
    VehicleID int NULL,
    Description nvarchar(250) NULL,
    Status nvarchar(20) NOT NULL,
    DistanceKm decimal(6,2) NULL,
    ExpectedTravelTimeMinutes int NULL,
    CONSTRAINT FK_Route_User FOREIGN KEY (UID) REFERENCES dbo.[User](UID),
    CONSTRAINT FK_Route_StartCity FOREIGN KEY (StartCityID) REFERENCES dbo.City(CityID),
    CONSTRAINT FK_Route_EndCity FOREIGN KEY (EndCityID) REFERENCES dbo.City(CityID),
    CONSTRAINT FK_Route_Vehicle FOREIGN KEY (VehicleID) REFERENCES dbo.Vehicle(VehicleID),
    CONSTRAINT CK_Route_DistanceKm_Positive CHECK (DistanceKm IS NULL OR DistanceKm > 0),
    CONSTRAINT CK_Route_ExpectedTravelTimeMinutes_Positive
        CHECK (ExpectedTravelTimeMinutes IS NULL OR ExpectedTravelTimeMinutes > 0)
);

CREATE TABLE dbo.Booking (
    BookingID int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    RouteID int NOT NULL,
    PassengerID int NOT NULL,
    BookingDate datetime NOT NULL DEFAULT (GETDATE()),
    Status nvarchar(20) NOT NULL,
    SeatsBooked int NOT NULL,
    PricePaid decimal(6,2) NOT NULL,
    CONSTRAINT FK_Booking_Route FOREIGN KEY (RouteID) REFERENCES dbo.Route(RouteID),
    CONSTRAINT FK_Booking_User FOREIGN KEY (PassengerID) REFERENCES dbo.[User](UID)
);

CREATE TABLE dbo.Itinerary (
    RouteID int NOT NULL,
    CityID int NOT NULL,
    StopOrder int NOT NULL,
    MinArrivalTime datetime NULL,
    MaximalDelay float NULL,
    PRIMARY KEY (RouteID, CityID),
    CONSTRAINT FK_Itinerary_Route FOREIGN KEY (RouteID) REFERENCES dbo.Route(RouteID),
    CONSTRAINT FK_Itinerary_City FOREIGN KEY (CityID) REFERENCES dbo.City(CityID)
);

CREATE TABLE dbo.Review (
    ReviewID int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    RouteID int NOT NULL,
    ReviewerID int NOT NULL,
    ReviewedUserID int NOT NULL,
    Rating int NOT NULL,
    Comment nvarchar(250) NULL,
    Date datetime NOT NULL DEFAULT (GETDATE()),
    CONSTRAINT FK_Review_Route FOREIGN KEY (RouteID) REFERENCES dbo.Route(RouteID),
    CONSTRAINT FK_Review_Reviewer FOREIGN KEY (ReviewerID) REFERENCES dbo.[User](UID),
    CONSTRAINT FK_Review_ReviewedUser FOREIGN KEY (ReviewedUserID) REFERENCES dbo.[User](UID)
);

CREATE TABLE dbo.Conversation (
    ConversationID int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    Title nvarchar(100) NULL,
    RouteID int NULL,
    CreatedBy int NOT NULL,
    CreatedAt datetime NOT NULL DEFAULT (GETDATE()),
    CONSTRAINT FK_Conversation_Route FOREIGN KEY (RouteID) REFERENCES dbo.Route(RouteID),
    CONSTRAINT FK_Conversation_User FOREIGN KEY (CreatedBy) REFERENCES dbo.[User](UID)
);

CREATE TABLE dbo.ConversationParticipant (
    ConversationID int NOT NULL,
    UserID int NOT NULL,
    JoinedAt datetime NOT NULL DEFAULT (GETDATE()),
    IsAdmin bit NOT NULL DEFAULT (0),
    LastSeenAt datetime NOT NULL DEFAULT (GETDATE()),
    PRIMARY KEY (ConversationID, UserID),
    CONSTRAINT FK_ConvPart_Conversation FOREIGN KEY (ConversationID) REFERENCES dbo.Conversation(ConversationID),
    CONSTRAINT FK_ConvPart_User FOREIGN KEY (UserID) REFERENCES dbo.[User](UID)
);

CREATE TABLE dbo.Message (
    MessageID int IDENTITY(1,1) NOT NULL PRIMARY KEY,
    ConversationID int NOT NULL,
    SenderID int NOT NULL,
    MessageContent nvarchar(250) NOT NULL,
    SentAt datetime NOT NULL DEFAULT (GETDATE()),
    CONSTRAINT FK_Message_Conversation FOREIGN KEY (ConversationID) REFERENCES dbo.Conversation(ConversationID),
    CONSTRAINT FK_Message_User FOREIGN KEY (SenderID) REFERENCES dbo.[User](UID)
);

CREATE TABLE dbo.CurrencyConverter (
    code nvarchar(10) NOT NULL,
    [desc] nvarchar(50) NOT NULL,
    rate float NOT NULL
);
```

## Dashboard features

The dashboard displays route counts for cities and countries using the same
Chart.js donut chart. Locations accounting for less than 2% of the chart total are grouped as
“Other”. Country counts include each route once per country, based on the
countries of its start, end, and itinerary cities. Cities without a country
code are excluded from the country chart.

The Graphs page also shows monthly route-booking history by departure month,
with a choice of line chart (default) or stacked bar chart.
Future routes are included, and a vertical marker identifies the current month.
A route is full if it has no available seats and at least one confirmed booking;
it is booked with room left if it has a confirmed booking and remaining seats;
it is not booked if it has no confirmed booking. These categories use current
route and booking records.

The Schengen route map uses the same country endpoint with a selectable departure
time range, initially the previous three calendar months through the current
time. The end time is exclusive and can be set in the future. Input times are
interpreted in the viewer's local time zone and converted to the API server's
local time zone for comparison with stored departure times. The country donut
continues to show all routes. The map shows the 29 Schengen member countries;
its borders use Natural Earth data from `world-atlas`. Country counts can also be
viewed in a table below the map.

Global KPIs default to the latest three calendar months. Selected date ranges
are interpreted in the viewer's local time and converted to the API server's
local time for route matching. Shared passenger-kilometres sum each
completed route's distance multiplied by confirmed booked seats; if any such
route lacks a distance, the total is unavailable. The average booking price is
the mean amount paid per confirmed booking on completed routes, in euros.
Completed carpools are completed routes with a confirmed booking. Active users
are distinct drivers and confirmed passengers on routes departing in the period,
regardless of route status. Routes are counted by departure date because creation
dates are not recorded. These historical figures use booking and route statuses
as currently recorded, not historical status snapshots.

Fully booked routes and available seats are current snapshots of upcoming active
routes; a fully booked route has zero remaining seats and a confirmed booking.
Estimated CO₂ emissions avoided are calculated for completed routes with
confirmed bookings using the supplied rates of 85, 113, and 128 g CO₂ per
person-kilometre for 2, 3, and 4 occupants respectively. Occupants include the
driver and confirmed booked seats, and everyone is assumed to travel the full
route because passenger boarding and drop-off distances are not recorded. The
estimate is unavailable if any completed carpool route in the period is missing
its distance or has an occupancy outside the supplied range.

The Platform overview can filter route-based KPIs by an inclusive departure-date
range, one city or one country, and international trips. A location matches a
route if it appears at the departure, arrival, or any itinerary stop.
International routes visit at least two distinct countries across those cities.
Comparison values use the immediately preceding range with the same number of
calendar days.
Upcoming-route snapshot cards use the location and international filters but
remain current snapshots, so they are not restricted by the selected date range.

The Private page lets you select a user and see cities on their completed
routes, either as driver or as a confirmed passenger. Each city is counted once
per route, including the start, end and itinerary stops. Passenger boarding and
drop-off locations are not recorded, so all route stops are included.

The user activity radar shows all-time completed rides (one per completed route
as driver or confirmed passenger), routes published, bookings made, full-route
distance on completed rides, and reviews given plus received. Each activity
value is scaled against the highest corresponding user value on the platform.
Distance is unavailable when any completed ride lacks a distance; users with
incomplete distance totals are excluded from the distance maximum. Reliability
is completed confirmed bookings divided by completed confirmed plus cancelled
bookings, irrespective of who cancelled. Pending, rejected and confirmed
bookings on unfinished routes are excluded. Dimensions without a meaningful
percentage are omitted from the radar and marked unavailable in its table.
Routes and bookings use their current recorded statuses.

This user selector is a prototype without authentication: anyone with access to
the dashboard or API can list users and view their statistics. Do not expose it
publicly without adding appropriate authentication and authorization.

