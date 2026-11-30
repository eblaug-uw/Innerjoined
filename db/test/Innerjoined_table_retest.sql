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

SELECT 1 AS step, 'Shared drives recoded' AS what_it_checks,
       COUNT(*) || ' rows now Shared' AS result
FROM grand_prix_result WHERE status = 'Shared'
UNION ALL
SELECT 2, 'Finished means has a finish spot',
       CASE WHEN COUNT(*) = 0 THEN 'OK' ELSE 'FOUND ' || COUNT(*) || ' rows' END
FROM grand_prix_result WHERE status = 'Finished' AND finish_position IS NULL
UNION ALL
SELECT 3, 'Team is not newer than its cars',
       CASE WHEN COUNT(*) = 0 THEN 'OK' ELSE 'FOUND ' || COUNT(*) || ' rows' END
FROM team t WHERE EXISTS (SELECT 1 FROM vehicle v WHERE v.team_id = t.team_id AND v.model_year < t.founded_year)
UNION ALL
SELECT 4, 'New rule: Finished with no finish spot',
       pg_temp.expect_fail($q$INSERT INTO grand_prix_result VALUES (1, 1170, 1588, NULL, NULL, 50, 1, NULL, 'Finished', 0)$q$)
UNION ALL
SELECT 5, 'New status: Shared is allowed',
       CASE WHEN pg_temp.expect_fail($q$INSERT INTO grand_prix_result VALUES (1, 1170, 1588, NULL, NULL, 0, 1, NULL, 'Shared', 0)$q$)
                 LIKE 'FAIL%' THEN 'PASS: Shared row accepted' ELSE 'FAIL: Shared row rejected' END
ORDER BY step;