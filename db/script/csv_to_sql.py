import argparse
import csv
import re
from pathlib import Path

# ---- Tables ----
TABLES = """
DROP TABLE IF EXISTS grand_prix_result, engine_supplier, employ, vehicle,
    grand_prix, driver, team, circuit, season CASCADE;

CREATE TABLE season (
    year INTEGER, start_date DATE, end_date DATE, points_system VARCHAR(256)
);

CREATE TABLE circuit (
    circuit_id INTEGER, name VARCHAR(64), type VARCHAR(9), length_per_lap NUMERIC(6,3),
    number_of_turns INTEGER, country VARCHAR(64), city VARCHAR(64), lap_record INTERVAL
);

CREATE TABLE team (
    team_id INTEGER, name VARCHAR(64), principal_first_name VARCHAR(32),
    principal_last_name VARCHAR(32), founded_year INTEGER, country VARCHAR(64), city VARCHAR(64)
);

CREATE TABLE driver (
    driver_id INTEGER, first_name VARCHAR(32), last_name VARCHAR(32),
    nationality VARCHAR(32), date_of_birth DATE, car_number INTEGER
);

CREATE TABLE grand_prix (
    grand_prix_id INTEGER, year INTEGER, circuit_id INTEGER, name VARCHAR(64),
    date DATE, weather VARCHAR(5), laps INTEGER, round INTEGER
);

CREATE TABLE vehicle (
    vehicle_id INTEGER, team_id INTEGER, model_year INTEGER, chassis_name VARCHAR(32),
    chassis_number VARCHAR(16), engine_model VARCHAR(64), weight NUMERIC(6,2)
);

CREATE TABLE employ (
    team_id INTEGER, driver_id INTEGER, start_date DATE, end_date DATE
);

CREATE TABLE engine_supplier (
    team_id INTEGER, year INTEGER, name VARCHAR(64)
);

CREATE TABLE grand_prix_result (
    driver_id INTEGER, grand_prix_id INTEGER, vehicle_id INTEGER,
    fastest_lap INTERVAL, total_time INTERVAL, laps_completed INTEGER,
    grid_position INTEGER, finish_position INTEGER, status VARCHAR(8), points NUMERIC(5,2)
);
"""

# ---- Constraints ----
CONSTRAINTS = """
-- Season
ALTER TABLE season ADD CONSTRAINT season_pk PRIMARY KEY (year);
ALTER TABLE season ALTER COLUMN start_date    SET NOT NULL;
ALTER TABLE season ALTER COLUMN end_date      SET NOT NULL;
ALTER TABLE season ALTER COLUMN points_system SET NOT NULL;
ALTER TABLE season ADD CONSTRAINT season_year_chk  CHECK (year >= 1950);
ALTER TABLE season ADD CONSTRAINT season_dates_chk CHECK (end_date > start_date);

-- Circuit
ALTER TABLE circuit ADD CONSTRAINT circuit_pk PRIMARY KEY (circuit_id);
ALTER TABLE circuit ALTER COLUMN name            SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN type            SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN length_per_lap  SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN number_of_turns SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN country         SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN city            SET NOT NULL;
ALTER TABLE circuit ADD CONSTRAINT circuit_name_uq        UNIQUE (name);
ALTER TABLE circuit ADD CONSTRAINT circuit_type_chk       CHECK (type IN ('Permanent', 'Street', 'Hybrid'));
ALTER TABLE circuit ADD CONSTRAINT circuit_length_chk     CHECK (length_per_lap > 0);
ALTER TABLE circuit ADD CONSTRAINT circuit_turns_chk      CHECK (number_of_turns > 0);
ALTER TABLE circuit ADD CONSTRAINT circuit_lap_record_chk CHECK (lap_record > INTERVAL '0');

-- Team
ALTER TABLE team ADD CONSTRAINT team_pk PRIMARY KEY (team_id);
ALTER TABLE team ALTER COLUMN name         SET NOT NULL;
ALTER TABLE team ALTER COLUMN founded_year SET NOT NULL;
ALTER TABLE team ALTER COLUMN country      SET NOT NULL;
ALTER TABLE team ALTER COLUMN city         SET NOT NULL;
ALTER TABLE team ADD CONSTRAINT team_founded_chk CHECK (founded_year >= 1900);

-- Driver
ALTER TABLE driver ADD CONSTRAINT driver_pk PRIMARY KEY (driver_id);
ALTER TABLE driver ALTER COLUMN first_name    SET NOT NULL;
ALTER TABLE driver ALTER COLUMN last_name     SET NOT NULL;
ALTER TABLE driver ALTER COLUMN nationality   SET NOT NULL;
ALTER TABLE driver ALTER COLUMN date_of_birth SET NOT NULL;
ALTER TABLE driver ADD CONSTRAINT driver_car_number_chk CHECK (car_number BETWEEN 0 AND 99);

-- GrandPrix
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_pk PRIMARY KEY (grand_prix_id);
ALTER TABLE grand_prix ALTER COLUMN year       SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN circuit_id SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN name       SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN date       SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN laps       SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN round      SET NOT NULL;
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_year_round_uq UNIQUE (year, round);
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_round_chk   CHECK (round > 0);
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_laps_chk    CHECK (laps > 0);
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_weather_chk CHECK (weather IN ('Dry', 'Wet', 'Mixed'));
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_year_fk
    FOREIGN KEY (year) REFERENCES season(year) ON DELETE RESTRICT;
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_circuit_fk
    FOREIGN KEY (circuit_id) REFERENCES circuit(circuit_id) ON DELETE RESTRICT;

-- Vehicle
ALTER TABLE vehicle ADD CONSTRAINT vehicle_pk PRIMARY KEY (vehicle_id);
ALTER TABLE vehicle ALTER COLUMN team_id      SET NOT NULL;
ALTER TABLE vehicle ALTER COLUMN model_year   SET NOT NULL;
ALTER TABLE vehicle ALTER COLUMN chassis_name SET NOT NULL;
ALTER TABLE vehicle ADD CONSTRAINT vehicle_chassis_number_uq UNIQUE (chassis_number);
ALTER TABLE vehicle ADD CONSTRAINT vehicle_model_year_chk    CHECK (model_year >= 1950);
ALTER TABLE vehicle ADD CONSTRAINT vehicle_weight_chk        CHECK (weight > 0);
ALTER TABLE vehicle ADD CONSTRAINT vehicle_team_fk
    FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE RESTRICT;

-- Employ
ALTER TABLE employ ADD CONSTRAINT employ_pk PRIMARY KEY (team_id, driver_id, start_date);
ALTER TABLE employ ADD CONSTRAINT employ_dates_chk CHECK (end_date IS NULL OR end_date >= start_date);
ALTER TABLE employ ADD CONSTRAINT employ_team_fk
    FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE RESTRICT;
ALTER TABLE employ ADD CONSTRAINT employ_driver_fk
    FOREIGN KEY (driver_id) REFERENCES driver(driver_id) ON DELETE RESTRICT;

-- EngineSupplier
ALTER TABLE engine_supplier ADD CONSTRAINT engine_supplier_pk PRIMARY KEY (team_id, year);
ALTER TABLE engine_supplier ALTER COLUMN name SET NOT NULL;
ALTER TABLE engine_supplier ADD CONSTRAINT engine_supplier_team_fk
    FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE RESTRICT;
ALTER TABLE engine_supplier ADD CONSTRAINT engine_supplier_year_fk
    FOREIGN KEY (year) REFERENCES season(year) ON DELETE RESTRICT;

-- GrandPrixResult
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_pk PRIMARY KEY (driver_id, grand_prix_id);
ALTER TABLE grand_prix_result ALTER COLUMN vehicle_id     SET NOT NULL;
ALTER TABLE grand_prix_result ALTER COLUMN status         SET NOT NULL;
ALTER TABLE grand_prix_result ALTER COLUMN points         SET NOT NULL;
ALTER TABLE grand_prix_result ALTER COLUMN laps_completed SET NOT NULL;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_finish_uq UNIQUE (grand_prix_id, finish_position);
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_status_chk
    CHECK (status IN ('Finished', 'DNF', 'DNS', 'DSQ', 'NC'));
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_points_chk   CHECK (points >= 0);
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_laps_chk     CHECK (laps_completed >= 0);
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_grid_chk     CHECK (grid_position >= 0);  -- 0 = pit-lane start
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_finish_chk   CHECK (finish_position > 0); -- NULL = not classified
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_fastest_chk  CHECK (fastest_lap > INTERVAL '0');
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_total_chk    CHECK (total_time  > INTERVAL '0');
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_driver_fk
    FOREIGN KEY (driver_id) REFERENCES driver(driver_id) ON DELETE RESTRICT;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_grand_prix_fk
    FOREIGN KEY (grand_prix_id) REFERENCES grand_prix(grand_prix_id) ON DELETE RESTRICT;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_vehicle_fk
    FOREIGN KEY (vehicle_id) REFERENCES vehicle(vehicle_id) ON DELETE RESTRICT;
"""

# ---- Load order ----
LOAD_ORDER = ["Season", "Circuit", "Team", "Driver", "GrandPrix",
              "Vehicle", "Employ", "EngineSupplier", "GrandPrixResult"]

# ---- Helper functions ----
TIME_COLUMNS = {"LapRecord", "FastestLap", "TotalTime"}

def snake(name):
    name = name.replace("ID", "Id")
    return re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()

def to_interval(value):
    return value if value.count(":") == 2 else "0:" + value

def sql_literal(column, value):
    if value == "":
        return "NULL"
    if column in TIME_COLUMNS:
        value = to_interval(value)
    return "'" + value.replace("'", "''") + "'"

# ---- CSV to INSERT statements ----
def table_inserts(csv_path, batch_size=1000):
    with open(csv_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        columns = reader.fieldnames
        table = snake(csv_path.stem)
        col_list = ", ".join(snake(c) for c in columns)

        batch = []
        for row in reader:
            values = ", ".join(sql_literal(c, row[c]) for c in columns)
            batch.append(f"({values})")
            if len(batch) == batch_size:
                yield f"INSERT INTO {table} ({col_list}) VALUES\n" + ",\n".join(batch) + ";\n"
                batch = []
        if batch:
            yield f"INSERT INTO {table} ({col_list}) VALUES\n" + ",\n".join(batch) + ";\n"

# ---- Row Level Security ----
RLS = "\n".join(
    f"ALTER TABLE {snake(t)} ENABLE ROW LEVEL SECURITY;\n"
    f"CREATE POLICY \"public read\" ON {snake(t)} FOR SELECT USING (true);"
    for t in LOAD_ORDER
)

# ---- Build the full SQL script ----
def build_sql(csv_dir):
    parts = ["BEGIN;", TABLES, CONSTRAINTS]
    for table in LOAD_ORDER:
        parts.append(f"\n-- {table}")
        parts.extend(table_inserts(csv_dir / f"{table}.csv"))
    parts += [RLS, "COMMIT;"]
    return "\n".join(parts)

# ---- Main ----
def main():
    p = argparse.ArgumentParser(description="CSV -> Postgres SQL script")
    p.add_argument("csv_dir", type=Path, help="folder containing the 9 CSVs")
    p.add_argument("--out", type=Path, default=Path("f1_rebuild.sql"))
    args = p.parse_args()

    sql = build_sql(args.csv_dir)
    args.out.write_text(sql, encoding="utf-8")
    print(f"Wrote {args.out} ({len(sql) / 1e6:.1f} MB)")

if __name__ == "__main__":
    main()