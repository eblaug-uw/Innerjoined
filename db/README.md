# Innerjoined – Database

The data pipeline behind Innerjoined.
It turns raw [F1DB](https://github.com/f1db/f1db) data (1950 – 2026 Round 21) into a 9-table PostgreSQL schema.

```
db/
├── requirements.txt
├── script/
│   ├── build_f1_csvs.py            # step 1
│   └── csv_to_sql.py               # step 2
├── csv/                            # output of step 1
├── schema/
│   ├── innerjoined_tables.sql      # output of step 2
│   ├── innerjoined_tables_fix.sql  # data fixes
│   └── rebuild_innerjoined.sql     # final database, fixes included
└── test/
    ├── Innerjoined_table_test.sql
    └── Innerjoined_table_retest.sql
```

## Schema

| Table             | Primary key                      | Foreign keys                                                         |
| ----------------- | -------------------------------- | -------------------------------------------------------------------- |
| season            | year                             |                                                                      |
| circuit           | circuit_id                       |                                                                      |
| team              | team_id                          |                                                                      |
| driver            | driver_id                        |                                                                      |
| grand_prix        | grand_prix_id                    | year → season, circuit_id → circuit                                  |
| vehicle           | vehicle_id                       | team_id → team                                                       |
| employ            | (team_id, driver_id, start_date) | team_id → team, driver_id → driver                                   |
| engine_supplier   | (team_id, year)                  | team_id → team, year → season                                        |
| grand_prix_result | (driver_id, grand_prix_id)       | driver_id → driver, grand_prix_id → grand_prix, vehicle_id → vehicle |

## Setup

Requires Python 3.9+.

```bash
cd db
pip install -r requirements.txt
```

Download from [F1DB Releases](https://github.com/f1db/f1db/releases): `v2026.21.0` .

```bash
curl -L -o f1db-csv.zip https://github.com/f1db/f1db/releases/download/v2026.21.0/f1db-csv.zip
unzip -o f1db-csv.zip -d f1db
rm f1db-csv.zip
```

## Running the pipeline

**Step 1: build the table CSVs**

```bash
python script/build_f1_csvs.py f1db csv
```

**Step 2: generate the SQL**

```bash
python script/csv_to_sql.py csv --out schema/innerjoined_tables.sql
```

**Step 3: load into PostgreSQL**

Requires the PostgreSQL client (`psql`). Set `DATABASE_URL` to your connection string, then run:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f schema/rebuild_innerjoined.sql
```

`rebuild_innerjoined.sql` is `innerjoined_tables.sql` with the fixes from `innerjoined_tables_fix.sql` built in: the `Shared` status for 83 shared-car entries, a rule that every `Finished` result has a finish position, and `founded_year` moved back to the team's first car where needed.

## Data sources

Dates are ISO (`YYYY-MM-DD`).

### Mock (generated) columns

| Table           | Column                        | How it was generated                                                                                         |
| --------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------ |
| GrandPrix       | Weather                       | Random Dry/Wet/Mixed (~83/7/10%); wet-prone circuits (Spa, Silverstone, Interlagos, Suzuka, etc.) ~60/20/20% |
| Vehicle         | Weight                        | Era minimum weight (e.g. 2022–25: 798 kg, 2026: 768 kg) + 0–12 kg                                            |
| Vehicle         | ChassisNumber                 | Chassis name + model year + sequence, e.g. `MCL392501`; unique, ≤16 alphanumeric chars                       |
| Team            | PrincipalFirstName / LastName | Random from a fixed name pool                                                                                |
| Team            | City                          | Real HQ for the 11 current teams; random motorsport city in the team's country for the rest                  |
| Circuit         | LapRecord (gaps only)         | Circuit length ÷ 200 km/h × (0.95 – 1.05), for circuits with no recorded lap times                           |
| GrandPrixResult | FastestLap (gaps only)        | Race's quickest recorded lap × (1.005 – 1.05); winner's average lap × 0.98 if the race has no lap data       |

### Derived from F1DB

| Table           | Column        | Source                                                                                                 |
| --------------- | ------------- | ------------------------------------------------------------------------------------------------------ |
| Circuit         | LapRecord     | Fastest race lap on the circuit's most recent layout                                                   |
| Circuit         | Type          | RACE → Permanent, STREET → Street, ROAD → Hybrid                                                       |
| Season          | Start/EndDate | First and last race on the season calendar                                                             |
| Season          | PointsSystem  | Official top-N points per era (fastest-lap bonuses excluded)                                           |
| Team            | FoundedYear   | First F1 season, or the team's first car year if earlier (proxy; F1DB has no founding dates)           |
| Employ          | Start/EndDate | First/last race of each unbroken stint with a team; EndDate NULL if the stint includes the latest race |
| EngineSupplier  | Name          | Engine make the team raced most that season                                                            |
| GrandPrixResult | Status        | `Shared` for the co-driver on 83 shared-car entries                                                    |

### NULLs kept on purpose

| Column                         | Reason                                                                                                              |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Driver.CarNumber               | Permanent numbers started in 2014                                                                                   |
| GrandPrixResult.TotalTime      | Retired or lapped                                                                                                   |
| GrandPrixResult.FinishPosition | Not classified; also the co-driver on 83 shared-car entries, Status `Shared` (UNIQUE (GrandPrixID, FinishPosition)) |
| GrandPrixResult.GridPosition   | No grid slot recorded, mostly DNS                                                                                   |
| GrandPrixResult.FastestLap     | 0 laps completed, or no lap/time data for the race                                                                  |

### Known approximations

- When a team ran more than one chassis in a season, F1DB doesn't say which car raced where. The team's races are split across its chassis in the order listed.
- Entries left out of GrandPrixResult: DNQ, DNPQ, EX, DNP. Only one row is kept per driver per race.
- Where a team's car isn't in F1DB's entrants list, a placeholder vehicle is created for that team and season (no engine model).

## Credits

Formula 1 data from [F1DB](https://github.com/f1db/f1db), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Mock columns listed above are not from F1DB.
