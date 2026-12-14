export const EXAMPLES = [
  {
    id: "team-drivers",
    kind: "Simple",
    title: "Team Drivers",
    param: { name: "team_id", label: "Team", table: "team", order: "name" },
    sql: `SELECT D.*, E.start_date, E.end_date
FROM DRIVER D JOIN EMPLOY E ON D.driver_id = E.driver_id
WHERE E.team_id = @team_id
ORDER BY D.last_name;`,
    purpose:
      "Lists drivers, including their start and end dates, who have been employed by the specified team (identified by @team_id). This information is utilized in the related drivers table within the season view.",
  },
  {
    id: "team-laps",
    kind: "Simple",
    title: "Team Total Laps",
    param: { name: "team_id", label: "Team", table: "team", order: "name" },
    sql: `SELECT SUM(R.laps_completed) AS total_laps
FROM grand_prix_result R
JOIN vehicle V ON R.vehicle_id = V.vehicle_id
WHERE V.team_id = @team_id;`,
    purpose:
      "Calculate the total number of laps completed by a team (using @team_id) by summing the laps completed by drivers employed by the team during their respective races. This is used to retrieve the total laps completed in the team view.",
  },
  {
    id: "driver-races",
    kind: "Simple",
    title: "Driver Races With Results",
    param: { name: "driver_id", label: "Driver", table: "driver", order: "last_name" },
    sql: `SELECT G.*, R.fastest_lap, R.laps_completed, R.grid_position, R.finish_position
          FROM grand_prix G JOIN grand_prix_result R ON G.grand_prix_id = R.grand_prix_id
          WHERE R.driver_id = @driver_id
          ORDER BY grand_prix_id;
          `,
    purpose: "Select the races, lap information, and placement information of the selected driver (specified by @driver_id)."
  },
  {
    id: "vehicle-engine",
    kind: "Simple",
    title: "Vehicle Engine Supplier",
    param: {
      name: "vehicle_id",
      label: "Vehicle",
      table: "vehicle",
      order: "model_year DESC, chassis_name",
    },
    sql: `SELECT E.*
FROM engine_supplier E
JOIN vehicle V ON E.team_id = V.team_id AND E.year = V.model_year
WHERE V.vehicle_id = @vehicle_id;`,
    purpose:
      "Retrieves the engine supplier for the specified vehicle (identified by @vehicle_id), matching the vehicle's team and model year. This function populates the engine supplier field in the vehicle view.",
  },
  {
    id: "grand-prix-teams",
    kind: "Simple",
    title: "Grand Prix Participating Teams",
    param: {
      name: "grand_prix_id",
      label: "Grand Prix",
      table: "grand_prix",
      order: "date DESC",
    },
    sql: `SELECT DISTINCT T.*
FROM team T
JOIN vehicle V ON T.team_id = V.team_id
JOIN grand_prix_result R ON V.vehicle_id = R.vehicle_id
WHERE R.grand_prix_id = @grand_prix_id
ORDER BY T.name;`,
    purpose:
      "Retrieve the distinct teams that participated in the specified race (identified by @grand_prix_id), and order the results by team name. This query populates the teams table in the grand_prix view.",
  },
  {
    id: "season-standings",
    kind: "Complex",
    title: "Season Driver Standings",
    param: {
      name: "year",
      label: "Season",
      table: "season",
      order: "year DESC",
    },
    sql: `SELECT D.driver_id, D.first_name, D.last_name,
T.team_id, T.name AS team_name,
SUM(R.laps_completed) AS total_laps,
SUM(R.points) AS total_points
FROM grand_prix_result R
JOIN grand_prix G ON R.grand_prix_id = G.grand_prix_id
JOIN driver D ON R.driver_id = D.driver_id
JOIN vehicle V ON R.vehicle_id = V.vehicle_id
JOIN team T ON V.team_id = T.team_id
WHERE G.year = @year
GROUP BY D.driver_id, T.team_id
ORDER BY total_points DESC;`,
    purpose:
      "Displays each driver who participated in the selected season (identified by @year), including their ID, name, team ID, team name, total laps completed, and total points earned. Drivers are ranked by total points in descending order. Each team is determined by the vehicle used in each race; therefore, drivers who changed teams mid-season are listed separately for each team. Points reflect Grand Prix results only and exclude sprint races. This data populates the driver standings table in the season view.",
  },
  {
    id: "season-teams",
    kind: "Complex",
    title: "Season Teams",
    param: {
      name: "year",
      label: "Season",
      table: "season",
      order: "year DESC",
    },
    sql: `SELECT T.*
FROM team T
WHERE T.team_id IN (
    SELECT V.team_id
    FROM vehicle V
    JOIN grand_prix_result R ON V.vehicle_id = R.vehicle_id
    JOIN grand_prix G ON R.grand_prix_id = G.grand_prix_id
    WHERE G.year = @year
)
ORDER BY T.name;`,
    purpose:
      "Lists the teams that had a driver participate in a race during the selected season (based on @year). This information populates the related teams table in the season view.",
  },
  {
    id: "circuit-fastest",
    kind: "Complex",
    title: "Circuit Fastest Drivers",
    param: {
      name: "circuit_id",
      label: "Circuit",
      table: "circuit",
      order: "name",
    },
    sql: `SELECT D.driver_id, D.first_name, D.last_name,
SUM(R.laps_completed) AS total_laps,
MIN(R.fastest_lap) AS fastest_lap
FROM driver D
JOIN grand_prix_result R ON D.driver_id = R.driver_id
JOIN grand_prix G ON R.grand_prix_id = G.grand_prix_id
WHERE G.circuit_id = @circuit_id
GROUP BY D.driver_id
HAVING MIN(R.fastest_lap) IS NOT NULL
ORDER BY MIN(R.fastest_lap)
LIMIT 30;`,
    purpose:
      "Displays the top 30 fastest drivers, the number of laps completed, and each driver's fastest lap on the selected circuit (determined by @circuit_id). This information populates the related drivers table in the circuit view.",
  },
  {
    id: "team-seasons",
    kind: "Complex",
    title: "Team Seasons",
    param: { name: "team_id", label: "Team", table: "team", order: "name" },
    sql: `SELECT S.*
FROM season S
WHERE S.year IN (
    SELECT G.year
    FROM grand_prix G
    JOIN grand_prix_result R ON G.grand_prix_id = R.grand_prix_id
    JOIN vehicle V ON R.vehicle_id = V.vehicle_id
    WHERE V.team_id = @team_id
)
ORDER BY S.year;`,
    purpose:
      "Displays all season information for seasons in which the selected team (identified by @team_id) participated through a hired driver competing in a Grand Prix. This is utilized in the related seasons table within the team view.",
  },
  {
    id: "driver-fastest-circuits",
    kind: "Complex",
    title: "Team Seasons",
    param: { name: "driver_id", label: "Driver", table: "driver", order: "last_name" },
    sql:
      `SELECT MAX(R.fastest_lap) AS "fastest_lap", G.name AS "grand prix name", G.date, C.*
      FROM driver D JOIN grand_prix_result R ON D.driver_id = R.driver_id JOIN grand_prix G ON R.grand_prix_id = G.grand_prix_id JOIN circuit C ON G.circuit_id = C.circuit_id
      WHERE D.driver_id = @driver_id AND R.fastest_lap IS NOT NULL
      GROUP BY C.circuit_id, R.fastest_lap, G.name, G.date
      ORDER BY R.fastest_lap ASC
      LIMIT 30;
      `,
    purpose: "Select the top 30 fastest laps, the date of the race, and the circuit information for the selected driver (specified by @driver_id)"
  }
];
