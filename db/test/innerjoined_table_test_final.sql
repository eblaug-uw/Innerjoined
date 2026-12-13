CREATE OR REPLACE FUNCTION pg_temp.expect_fail(stmt TEXT)
RETURNS TEXT AS $$
DECLARE
    v_constraint TEXT;
    v_msg        TEXT;
BEGIN
    BEGIN
        EXECUTE stmt;
        RAISE EXCEPTION '__accepted__';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM = '__accepted__' THEN
            RETURN 'FAIL: bad row was ACCEPTED';
        END IF;
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME, v_msg = MESSAGE_TEXT;
        RETURN 'PASS: ' || COALESCE(NULLIF(v_constraint, ''), 'NOT NULL') || ' - ' || v_msg;
    END;
END;
$$ LANGUAGE plpgsql;

SELECT test_no, test_type, what_it_tests, result
FROM (
    SELECT test_no, 'Bad data' AS test_type, what_it_tests, pg_temp.expect_fail(stmt) AS result
    FROM (VALUES
    ( 1, 'Season 1950 already exists',
         $q$INSERT INTO season VALUES (1950, '1950-05-01', '1950-09-01', '8-6-4-3-2')$q$),
    ( 2, 'Season ends before it starts',
         $q$INSERT INTO season VALUES (2099, '2099-10-01', '2099-03-01', '25-18-15')$q$),
    ( 3, 'Year is before 1950',
         $q$INSERT INTO season VALUES (1949, '1949-05-01', '1949-09-01', '8-6-4-3-2')$q$),
    ( 4, 'Circuit ID already used',
         $q$INSERT INTO circuit VALUES (1, 'New Track', 'Permanent', 5.0, 10, 'X', 'X', NULL)$q$),
    ( 5, 'Circuit name already used',
         $q$INSERT INTO circuit SELECT 99999, name, 'Permanent', 5.0, 10, 'X', 'X', NULL FROM circuit LIMIT 1$q$),
    ( 6, 'Wrong circuit type',
         $q$INSERT INTO circuit VALUES (99999, 'Test Oval', 'Oval', 2.5, 4, 'USA', 'Test', NULL)$q$),
    ( 7, 'Lap length below zero',
         $q$INSERT INTO circuit VALUES (99999, 'Bad Length', 'Street', -3.2, 10, 'X', 'X', NULL)$q$),
    ( 8, 'Circuit has 0 turns',
         $q$INSERT INTO circuit VALUES (99999, 'No Turns', 'Permanent', 5.0, 0, 'X', 'X', NULL)$q$),
    ( 9, 'Lap record is zero',
         $q$INSERT INTO circuit VALUES (99999, 'Zero Record', 'Permanent', 5.0, 10, 'X', 'X', '0:0:00')$q$),
    (10, 'Team ID already used',
         $q$INSERT INTO team VALUES (1, 'New Team', NULL, NULL, 2000, 'UK', 'London')$q$),
    (11, 'Team founded before 1900',
         $q$INSERT INTO team VALUES (99999, 'Old Team', NULL, NULL, 1850, 'UK', 'London')$q$),
    (12, 'Driver ID already used',
         $q$INSERT INTO driver VALUES (1, 'New', 'Driver', 'British', '2000-01-01', 5)$q$),
    (13, 'No last name',
         $q$INSERT INTO driver VALUES (99999, 'Test', NULL, 'British', '2000-01-01', 5)$q$),
    (14, 'Car number over 99',
         $q$INSERT INTO driver VALUES (99999, 'Test', 'Driver', 'British', '2000-01-01', 150)$q$),
    (15, 'Race ID already used',
         $q$INSERT INTO grand_prix VALUES (1, 2021, 1, 'New GP', '2021-06-01', 'Dry', 50, 99)$q$),
    (16, 'Two races with same year and round',
         $q$INSERT INTO grand_prix SELECT 99999, year, circuit_id, 'Dup Round GP', date, 'Dry', 50, round FROM grand_prix LIMIT 1$q$),
    (17, 'Round is 0',
         $q$INSERT INTO grand_prix VALUES (99999, 2021, 1, 'Round Zero GP', '2021-06-01', 'Dry', 50, 0)$q$),
    (18, 'Race has 0 laps',
         $q$INSERT INTO grand_prix VALUES (99999, 2021, 1, 'No Laps GP', '2021-06-01', 'Dry', 0, 99)$q$),
    (19, 'Wrong weather value',
         $q$INSERT INTO grand_prix VALUES (99999, 2021, 1, 'Snow GP', '2021-06-01', 'Snow', 50, 99)$q$),
    (20, 'Delete a season that has races',
         $q$DELETE FROM season WHERE year = 1950$q$),
    (21, 'Circuit does not exist',
         $q$INSERT INTO grand_prix VALUES (99999, 2021, 99999, 'Nowhere GP', '2021-06-01', 'Dry', 50, 99)$q$),
    (22, 'Vehicle ID already used',
         $q$INSERT INTO vehicle VALUES (1, 1, 2021, 'New Car', 'ZZ-99', 'V6', 798)$q$),
    (23, 'Chassis number already used',
         $q$INSERT INTO vehicle SELECT 9999, team_id, model_year, chassis_name, chassis_number, engine_model, weight FROM vehicle WHERE chassis_number IS NOT NULL LIMIT 1$q$),
    (24, 'Car year before 1950',
         $q$INSERT INTO vehicle VALUES (9999, 1, 1949, 'Old Car', 'OC-01', 'V6', 798)$q$),
    (25, 'Weight below 400',
         $q$INSERT INTO vehicle VALUES (9999, 1, 2021, 'Feather', 'FT-01', 'V6', -5)$q$),
    (26, 'Team does not exist',
         $q$INSERT INTO vehicle VALUES (9999, 99999, 2021, 'Ghost', 'GH-01', 'V6', 798)$q$),
    (27, 'Same contract entered twice',
         $q$INSERT INTO employ SELECT * FROM employ LIMIT 1$q$),
    (28, 'Contract ends before it starts',
         $q$INSERT INTO employ VALUES (1, 1, '2021-06-01', '2020-01-01')$q$),
    (29, 'Contract with team that does not exist',
         $q$INSERT INTO employ VALUES (99999, 1, '2021-01-01', NULL)$q$),
    (30, 'Contract with driver that does not exist',
         $q$INSERT INTO employ VALUES (1, 99999, '2021-01-01', NULL)$q$),
    (31, 'Two engine suppliers in one year',
         $q$INSERT INTO engine_supplier SELECT team_id, year, 'Second Supplier' FROM engine_supplier LIMIT 1$q$),
    (32, 'Supplier for team that does not exist',
         $q$INSERT INTO engine_supplier VALUES (99999, 2021, 'Ghost Engines')$q$),
    (33, 'Supplier for season that does not exist',
         $q$INSERT INTO engine_supplier VALUES (1, 2099, 'Future Engines')$q$),
    (34, 'Same driver twice in one race',
         $q$INSERT INTO grand_prix_result SELECT driver_id, grand_prix_id, vehicle_id, NULL, NULL, 0, 1, NULL, 'DNF', 0 FROM grand_prix_result LIMIT 1$q$),
    (35, 'Two drivers in the same finish spot',
         $q$INSERT INTO grand_prix_result
            SELECT e.driver_id, g.grand_prix_id, 1588, NULL, NULL, 0, 1, 1, 'Finished', 0
            FROM employ e JOIN grand_prix g ON g.date BETWEEN e.start_date AND COALESCE(e.end_date, '9999-12-31')
            WHERE NOT EXISTS (SELECT 1 FROM grand_prix_result r WHERE r.driver_id = e.driver_id AND r.grand_prix_id = g.grand_prix_id)
              AND EXISTS (SELECT 1 FROM grand_prix_result r WHERE r.grand_prix_id = g.grand_prix_id AND r.finish_position = 1)
            LIMIT 1$q$),
    (36, 'Wrong status value',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, NULL, 0, 1, NULL, 'Crashed', 0)$q$),
    (37, 'Points below zero',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, NULL, 0, 1, NULL, 'DNF', -5)$q$),
    (38, 'Laps done below zero',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, NULL, -1, 1, NULL, 'DNF', 0)$q$),
    (39, 'Grid spot below zero',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, NULL, 0, -1, NULL, 'DNF', 0)$q$),
    (40, 'Finish spot is 0',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, NULL, 50, 1, 0, 'Finished', 0)$q$),
    (41, 'Fastest lap is zero',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, '0:0:00', NULL, 1, 1, NULL, 'DNF', 0)$q$),
    (42, 'Race time is zero',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, '0:0:00', 50, 1, NULL, 'DNF', 0)$q$),
    (43, 'Driver does not exist',
         $q$INSERT INTO grand_prix_result VALUES (99999, 1170, 1588, NULL, NULL, 0, 1, NULL, 'DNF', 0)$q$),
    (44, 'Delete a race that has results',
         $q$DELETE FROM grand_prix WHERE grand_prix_id = 1170$q$),
    (45, 'Vehicle does not exist',
         $q$INSERT INTO grand_prix_result
            SELECT e.driver_id, g.grand_prix_id, 99999, NULL, NULL, 0, 1, NULL, 'DNF', 0
            FROM employ e JOIN grand_prix g ON g.date BETWEEN e.start_date AND COALESCE(e.end_date, '9999-12-31')
            WHERE NOT EXISTS (SELECT 1 FROM grand_prix_result r WHERE r.driver_id = e.driver_id AND r.grand_prix_id = g.grand_prix_id)
            LIMIT 1$q$),
    (46, 'Season start date before 1950',
         $q$INSERT INTO season VALUES (1955, '1945-04-03', '1945-10-14', '25-18-15')$q$),
    (47, 'Season start and end are not in the season year',
         $q$INSERT INTO season VALUES (1955, '1956-01-01', '1956-02-02', '25-18-15')$q$),
    (48, 'Circuit ID is too large',
         $q$INSERT INTO circuit VALUES (100000, 'test id', 'Permanent', 10, 10, 'X', 'X', NULL)$q$),
    (49, 'Circuit length per lap is too large',
         $q$INSERT INTO circuit VALUES (99999, 'test id', 'Permanent', 999.00, 10, 'X', 'X', NULL)$q$),
    (50, 'Circuit number of turns is too large',
         $q$INSERT INTO circuit VALUES (99999, 'test id', 'Permanent', 10, 1000, 'X', 'X', NULL)$q$),
    (51, 'Driver ID too large',
         $q$INSERT INTO driver VALUES (100000, 'New', 'Driver', 'British', '2000-01-01', 5)$q$),
    (52, 'Team ID too large',
         $q$INSERT INTO team VALUES (10000000, 'New Team', NULL, NULL, 2000, 'UK', 'London')$q$),
    (53, 'Driver age too small (TRIGGER)',
         $q$INSERT INTO driver VALUES (99999, 'New', 'Driver', 'British', '2025-01-01', 5)$q$),
    (54, 'Race ID too large',
         $q$INSERT INTO grand_prix VALUES (1000000000, 2021, 1, 'New GP', '2021-06-01', 'Dry', 50, 99)$q$),
    (55, 'Race date before 1950',
         $q$INSERT INTO grand_prix VALUES (99999, 1944, 1, 'New GP', '1944-06-01', 'Dry', 50, 99)$q$),
    (56, 'Race laps over 200',
         $q$INSERT INTO grand_prix VALUES (99999, 2021, 1, 'New GP', '2021-06-01', 'Dry', 201, 99)$q$),
    (57, 'Race rounds over 100',
         $q$INSERT INTO grand_prix VALUES (99999, 2021, 1, 'New GP', '2021-06-01', 'Dry', 50, 101)$q$),
    (58, 'Race date exists outside season (TRIGGER)',
         $q$INSERT INTO grand_prix VALUES (99999, 2021, 1, 'New GP', '2021-01-01', 'Dry', 50, 99)$q$),
    (59, 'Vehicle weight above 1000',
         $q$INSERT INTO vehicle VALUES (9999, 1, 2021, 'New Car', 'ZZ-99', 'V6', 1050)$q$),
    (60, 'Vehicle ID above 9999',
         $q$INSERT INTO vehicle VALUES (10000, 1, 2021, 'New Car', 'ZZ-99', 'V6', 798)$q$),
    (61, 'Contract starts before 1950',
         $q$INSERT INTO employ VALUES (99999, 1, '1944-01-01', NULL)$q$),
    (62, 'Result total time above 4:30:00',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, '4:31:05', 0, 1, NULL, 'DNF', 20)$q$),
    (63, 'Result total laps above grand prix laps (TRIGGER)',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, NULL, 51, 1, NULL, 'DNF', 20)$q$),
    (64, 'Result grid position above 40',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, NULL, 20, 41, NULL, 'DNF', 20)$q$),
    (65, 'Result finish position above 40',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, NULL, 20, 1, 42, 'DNF', 20)$q$),
    (66, 'Result points above 50',
         $q$INSERT INTO grand_prix_result VALUES (116, 1170, 1588, NULL, NULL, 20, 1, NULL, 'DNF', 51)$q$),
    (67, 'Result driver not employed at time of race (TRIGGER)',
         $q$INSERT INTO grand_prix_result VALUES (1, 1170, 1588, NULL, NULL, 20, 1, NULL, 'DNF', 24)$q$)
    ) AS t(test_no, what_it_tests, stmt)

    UNION ALL

    SELECT test_no, 'Data check', what_it_tests,
           CASE WHEN bad_rows = 0 THEN 'OK' ELSE 'FOUND ' || bad_rows || ' rows' END
    FROM (
        SELECT 68 AS test_no, 'Season dates are in its own year' AS what_it_tests, COUNT(*) AS bad_rows
        FROM season WHERE EXTRACT(YEAR FROM start_date) <> year OR EXTRACT(YEAR FROM end_date) <> year
        UNION ALL
        SELECT 69, 'Race rounds have no gaps', COUNT(*)
        FROM (SELECT year FROM grand_prix GROUP BY year HAVING MAX(round) <> COUNT(*)) x
        UNION ALL
        SELECT 70, 'Rounds are in date order', COUNT(*)
        FROM grand_prix a JOIN grand_prix b ON a.year = b.year AND a.round < b.round AND a.date > b.date
        UNION ALL
        SELECT 71, 'Race date is inside its season', COUNT(*)
        FROM grand_prix g JOIN season s USING (year) WHERE g.date NOT BETWEEN s.start_date AND s.end_date
        UNION ALL
        SELECT 72, 'Every race has results', COUNT(*)
        FROM grand_prix g WHERE NOT EXISTS (SELECT 1 FROM grand_prix_result r WHERE r.grand_prix_id = g.grand_prix_id)
        UNION ALL
        SELECT 73, 'Team is not newer than its cars', COUNT(*)
        FROM team t WHERE EXISTS (SELECT 1 FROM vehicle v WHERE v.team_id = t.team_id AND v.model_year < t.founded_year)
        UNION ALL
        SELECT 74, 'Team has an engine supplier each year it races', COUNT(*)
        FROM (SELECT DISTINCT v.team_id, g.year FROM grand_prix_result r JOIN vehicle v USING (vehicle_id) JOIN grand_prix g USING (grand_prix_id)
              WHERE NOT EXISTS (SELECT 1 FROM engine_supplier e WHERE e.team_id = v.team_id AND e.year = g.year)) x
        UNION ALL
        SELECT 75, 'Every driver has a contract', COUNT(*)
        FROM driver d WHERE NOT EXISTS (SELECT 1 FROM employ e WHERE e.driver_id = d.driver_id)
        UNION ALL
        SELECT 76, 'Driver contracts do not overlap', COUNT(*)
        FROM employ a JOIN employ b ON a.driver_id = b.driver_id AND (a.team_id, a.start_date) < (b.team_id, b.start_date)
              AND a.start_date <= COALESCE(b.end_date, '9999-12-31') AND b.start_date <= COALESCE(a.end_date, '9999-12-31')
        UNION ALL
        SELECT 77, 'Driver is at least 16 on race day', COUNT(*)
        FROM grand_prix_result r JOIN driver d USING (driver_id) JOIN grand_prix g USING (grand_prix_id)
              WHERE AGE(g.date, d.date_of_birth) < INTERVAL '16 years'
        UNION ALL
        SELECT 78, 'Car year matches race year', COUNT(*)
        FROM grand_prix_result r JOIN vehicle v USING (vehicle_id) JOIN grand_prix g USING (grand_prix_id) WHERE v.model_year <> g.year
        UNION ALL
        SELECT 79, 'Driver is on the car''s team', COUNT(*)
        FROM grand_prix_result r JOIN vehicle v USING (vehicle_id) JOIN grand_prix g USING (grand_prix_id)
              WHERE NOT EXISTS (SELECT 1 FROM employ e WHERE e.driver_id = r.driver_id AND e.team_id = v.team_id
                                AND g.date >= e.start_date AND (e.end_date IS NULL OR g.date <= e.end_date))
        UNION ALL
        SELECT 80, 'No two drivers share a grid spot', COUNT(*)
        FROM (SELECT grand_prix_id, grid_position FROM grand_prix_result WHERE grid_position > 0
              GROUP BY grand_prix_id, grid_position HAVING COUNT(*) > 1) x
        UNION ALL
        SELECT 81, 'Laps done is not more than race laps', COUNT(*)
        FROM grand_prix_result r JOIN grand_prix g USING (grand_prix_id) WHERE r.laps_completed > g.laps
        UNION ALL
        SELECT 82, 'Winner did every lap', COUNT(*)
        FROM grand_prix_result r JOIN grand_prix g USING (grand_prix_id) WHERE r.finish_position = 1 AND r.laps_completed <> g.laps
        UNION ALL
        SELECT 83, 'Did not start means 0 laps', COUNT(*)
        FROM grand_prix_result WHERE status = 'DNS' AND laps_completed > 0
        UNION ALL
        SELECT 84, 'Did not start means 0 points', COUNT(*)
        FROM grand_prix_result WHERE status = 'DNS' AND points > 0
        UNION ALL
        SELECT 85, 'DNF or DNS has no race time', COUNT(*)
        FROM grand_prix_result WHERE status IN ('DNF', 'DNS') AND total_time IS NOT NULL
        UNION ALL
        SELECT 86, 'DNF, DNS or DSQ has no finish spot', COUNT(*)
        FROM grand_prix_result WHERE status IN ('DNF', 'DNS', 'DSQ') AND finish_position IS NOT NULL
        UNION ALL
        SELECT 87, 'Finished means has a finish spot', COUNT(*)
        FROM grand_prix_result WHERE status = 'Finished' AND finish_position IS NULL
        UNION ALL
        SELECT 88, 'Higher finish spot has faster time', COUNT(*)
        FROM grand_prix_result a JOIN grand_prix_result b ON a.grand_prix_id = b.grand_prix_id
              AND a.finish_position < b.finish_position AND a.total_time > b.total_time
        UNION ALL
        SELECT 89, 'Fastest lap is shorter than race time', COUNT(*)
        FROM grand_prix_result WHERE fastest_lap > total_time
    ) c

    UNION ALL

    SELECT test_no, 'Retest', what_it_tests, result
    FROM (
        SELECT 90 AS test_no, 'Shared drives recoded' AS what_it_tests,
               COUNT(*) || ' rows now Shared' AS result
        FROM grand_prix_result WHERE status = 'Shared'
        UNION ALL
        SELECT 91, 'New rule: Finished with no finish spot',
               pg_temp.expect_fail($q$INSERT INTO grand_prix_result
                   SELECT e.driver_id, g.grand_prix_id, 1588, NULL, NULL, 0, 1, NULL, 'Finished', 0
                   FROM employ e JOIN grand_prix g ON g.date BETWEEN e.start_date AND COALESCE(e.end_date, '9999-12-31')
                   WHERE NOT EXISTS (SELECT 1 FROM grand_prix_result r WHERE r.driver_id = e.driver_id AND r.grand_prix_id = g.grand_prix_id)
                   LIMIT 1$q$)
        UNION ALL
        SELECT 92, 'New status: Shared is allowed',
               CASE WHEN pg_temp.expect_fail($q$INSERT INTO grand_prix_result
                   SELECT e.driver_id, g.grand_prix_id, 1588, NULL, NULL, 0, 1, NULL, 'Shared', 0
                   FROM employ e JOIN grand_prix g ON g.date BETWEEN e.start_date AND COALESCE(e.end_date, '9999-12-31')
                   WHERE NOT EXISTS (SELECT 1 FROM grand_prix_result r WHERE r.driver_id = e.driver_id AND r.grand_prix_id = g.grand_prix_id)
                   LIMIT 1$q$)
                    LIKE 'FAIL%' THEN 'PASS: Shared row accepted' ELSE 'FAIL: Shared row rejected' END
    ) r
) all_tests
ORDER BY test_no;