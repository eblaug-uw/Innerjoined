--Season
ALTER TABLE season ADD CONSTRAINT season_start_date_chk  	CHECK (start_date >= '1950-01-01');

--Circuit
ALTER TABLE circuit ADD CONSTRAINT circuit_id_chk		CHECK (circuit_id > 0 AND circuit_id <= 99999);
ALTER TABLE circuit DROP CONSTRAINT circuit_length_chk;
ALTER TABLE circuit DROP CONSTRAINT circuit_turns_chk;
ALTER TABLE circuit ADD CONSTRAINT circuit_length_chk 	CHECK (length_per_lap > 0 AND length_per_lap <= 100.000);
ALTER TABLE circuit ADD CONSTRAINT circuit_turns_chk 		CHECK (number_of_turns > 0 AND number_of_turns <= 100);

--Driver
ALTER TABLE driver ADD CONSTRAINT driver_id_chk		CHECK(driver_id > 0 AND driver_id <= 99999);

CREATE OR REPLACE FUNCTION driver_check_age()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.date_of_birth > (CURRENT_DATE - INTERVAL '16 years')::date THEN
    RAISE EXCEPTION 'driver must be at least 16 years old';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER validate_driver_age
BEFORE INSERT OR UPDATE ON public.driver
FOR EACH ROW
EXECUTE FUNCTION public.driver_check_age();

--Grand_prix
ALTER TABLE grand_prix DELETE CONSTRAINT grand_prix_id_chk;
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_id_chk 	CHECK(grand_prix_id > 0 AND grand_prix_id <= 99999);
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_date_chk	CHECK(date >= '1950-05-13');
ALTER TABLE grand_prix DELETE CONSTRAINT grand_prix_laps_chk;
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_laps_chk  CHECK (laps > 0 AND laps <= 200);
ALTER TABLE grand_prix DELETE CONSTRAINT grand_prix_round_chk;
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_round_chk CHECK (round > 0 AND round <= 100);

CREATE OR REPLACE FUNCTION grand_prix_check_season() 
RETURNS TRIGGER 
LANGUAGE plpgsql
AS $$
BEGIN 
	IF NOT EXISTS(
		SELECT 1
		FROM SEASON S
		WHERE NEW.year = S.year AND NEW.date >= S.start_date AND NEW.date <= S.end_date
	)
	THEN 
		RAISE EXCEPTION 'grand_prix date does not fit in related season';
	END IF;
	RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER validate_grand_prix_date
BEFORE INSERT OR UPDATE ON grand_prix
FOR EACH ROW EXECUTE FUNCTION grand_prix_check_season();

--Vehicle
ALTER TABLE vehicle ADD CONSTRAINT vehicle_id_chk		CHECK(vehicle_id > 0 AND vehicle_id <= 9999);
ALTER TABLE vehicle DELETE CONSTRAINT vehicle_weight_chk;
ALTER TABLE vehicle ADD CONSTRAINT vehicle_weight_chk         CHECK(weight > 400.00 AND weight < 1000.00);

--Employ
ALTER TABLE employ ADD CONSTRAINT employ_start_date_chk	CHECK(start_date >= '1950-01-01');

--Grand_prix_result
ALTER TABLE grand_prix_result DELETE CONSTRAINT grand_prix_result_points_chk;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_points_chk   CHECK (points >= 0 AND points <= 50);
ALTER TABLE grand_prix_result DELETE CONSTRAINT grand_prix_result_laps_chk;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_laps_chk     CHECK (laps_completed >= 0 AND laps_completed <= 200);
ALTER TABLE grand_prix_result DELETE CONSTRAINT grand_prix_result_grid_chk;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_grid_chk     CHECK (grid_position >= 0 AND grid_position <= 40);
ALTER TABLE grand_prix_result DELETE CONSTRAINT grand_prix_result_finish_chk;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_finish_chk   CHECK (finish_position > 0 AND finish_position <= 40);
ALTER TABLE grand_prix_result DELETE CONSTRAINT grand_prix_result_fastest_chk;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_fastest_chk  CHECK (fastest_lap > INTERVAL '0');
ALTER TABLE grand_prix_result DELETE CONSTRAINT grand_prix_result_total_chk;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_total_chk    CHECK (total_time  > INTERVAL '0' AND total_time <= INTERVAL '04:30:00');

CREATE OR REPLACE FUNCTION result_check_laps() 
RETURNS TRIGGER 
LANGUAGE plpgsql
AS $$
BEGIN
	IF EXISTS(
		SELECT 1
		FROM grand_prix G
		WHERE NEW.grand_prix_id = G.grand_prix_id AND NEW.laps_completed > G.laps
	)
	THEN
		RAISE EXCEPTION 'Results completed laps exceed laps in race';
	END IF;
	RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER validate_result_laps
BEFORE INSERT ON grand_prix_result
FOR EACH ROW EXECUTE FUNCTION result_check_laps();

CREATE OR REPLACE FUNCTION result_check_driver() 
RETURNS TRIGGER 
LANGUAGE plpgsql
AS $$
BEGIN
	IF NOT EXISTS(
		SELECT 1
        FROM EMPLOY E, grand_prix G
		WHERE NEW.driver_id = E.driver_id AND NEW.grand_prix_id = G.grand_prix_id AND G.date >= E.start_date AND (G.date <= E.end_date OR E.end_date IS NULL)
	)
	THEN
		RAISE EXCEPTION 'Results driver is not employed at the time of the race';
	END IF;
	RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER validate_result_driver
BEFORE INSERT ON grand_prix_result
FOR EACH ROW EXECUTE FUNCTION result_check_driver();