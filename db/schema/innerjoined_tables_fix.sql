BEGIN;

ALTER TABLE grand_prix_result DROP CONSTRAINT grand_prix_result_status_chk;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_status_chk
    CHECK (status IN ('Finished', 'DNF', 'DNS', 'DSQ', 'NC', 'Shared'));

UPDATE grand_prix_result
SET    status = 'Shared'
WHERE  status = 'Finished'
  AND  finish_position IS NULL;

ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_finished_pos_chk
    CHECK (status <> 'Finished' OR finish_position IS NOT NULL);

UPDATE team t
SET    founded_year = v.first_year
FROM  (SELECT team_id, MIN(model_year) AS first_year
       FROM vehicle GROUP BY team_id) v
WHERE  v.team_id = t.team_id
  AND  v.first_year < t.founded_year;

COMMIT;