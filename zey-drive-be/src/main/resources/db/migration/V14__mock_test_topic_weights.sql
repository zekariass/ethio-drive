-- Mock-test rules per licence category: every category gets a configuration (the "All" category had none, so a mock
-- test for it could not start) and balanced topic weights. Without weights a test follows the size of the question
-- bank, which made almost half of every test vehicle-technology questions.
-- Weights are questions out of 50. "All" draws from the whole bank, vehicle-specific topics included.
-- Settings an admin already made (a configuration that exists, weights that are not empty) are kept.

INSERT INTO mock_test_configs (jurisdiction_id, licence_category_id, total_questions, duration_minutes, pass_mark,
                               topic_weights, avoid_recent_sessions, active)
SELECT lc.jurisdiction_id, lc.id, 50, 60, 37, '{}'::jsonb, 2, TRUE
FROM licence_categories lc
WHERE lc.active
ON CONFLICT (jurisdiction_id, licence_category_id) DO NOTHING;

WITH weights (licences, topic, weight) AS (
    VALUES
        -- All: the shared topics plus every vehicle type
        (ARRAY['ALL'], 'signs', 10), (ARRAY['ALL'], 'markings', 6), (ARRAY['ALL'], 'rules', 8),
        (ARRAY['ALL'], 'road-use', 1), (ARRAY['ALL'], 'licences', 1), (ARRAY['ALL'], 'behaviour', 5),
        (ARRAY['ALL'], 'technology', 5), (ARRAY['ALL'], 'safety', 4), (ARRAY['ALL'], 'planning', 1),
        (ARRAY['ALL'], 'dry-cargo', 1), (ARRAY['ALL'], 'liquid-cargo', 1), (ARRAY['ALL'], 'passenger', 2),
        (ARRAY['ALL'], 'motorcycle', 3), (ARRAY['ALL'], 'trailers', 2),
        -- Car
        (ARRAY['AUTO'], 'signs', 12), (ARRAY['AUTO'], 'markings', 7), (ARRAY['AUTO'], 'rules', 10),
        (ARRAY['AUTO'], 'road-use', 1), (ARRAY['AUTO'], 'licences', 2), (ARRAY['AUTO'], 'behaviour', 7),
        (ARRAY['AUTO'], 'technology', 6), (ARRAY['AUTO'], 'safety', 4), (ARRAY['AUTO'], 'planning', 1),
        -- Motorcycle
        (ARRAY['MOTO'], 'signs', 10), (ARRAY['MOTO'], 'markings', 6), (ARRAY['MOTO'], 'rules', 9),
        (ARRAY['MOTO'], 'road-use', 1), (ARRAY['MOTO'], 'licences', 1), (ARRAY['MOTO'], 'behaviour', 5),
        (ARRAY['MOTO'], 'technology', 4), (ARRAY['MOTO'], 'safety', 4), (ARRAY['MOTO'], 'planning', 1),
        (ARRAY['MOTO'], 'motorcycle', 9),
        -- Taxi and public transport
        (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'signs', 10), (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'markings', 6),
        (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'rules', 9), (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'road-use', 1),
        (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'licences', 1), (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'behaviour', 5),
        (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'technology', 5), (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'safety', 4),
        (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'planning', 1), (ARRAY['TAXI1','TAXI2','PUBLIC1','PUBLIC2'], 'passenger', 8),
        -- Dry and liquid cargo
        (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'signs', 9), (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'markings', 5),
        (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'rules', 8), (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'road-use', 1),
        (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'licences', 1), (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'behaviour', 5),
        (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'technology', 6), (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'safety', 4),
        (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'planning', 1), (ARRAY['DRY1','DRY2','LIQUID1','LIQUID2'], 'trailers', 4),
        (ARRAY['DRY1','DRY2'], 'dry-cargo', 6), (ARRAY['LIQUID1','LIQUID2'], 'liquid-cargo', 6)
), per_config AS (
    SELECT m.id, jsonb_object_agg(c.id::text, w.weight) AS topic_weights
    FROM mock_test_configs m
    JOIN licence_categories lc ON lc.id = m.licence_category_id
    JOIN weights w ON lc.code = ANY (w.licences)
    JOIN categories c ON c.code = w.topic AND c.parent_id IS NULL AND c.deleted_at IS NULL
        AND c.jurisdiction_id = m.jurisdiction_id
    GROUP BY m.id
)
UPDATE mock_test_configs m
SET topic_weights = p.topic_weights, updated_at = NOW()
FROM per_config p
WHERE p.id = m.id AND COALESCE(m.topic_weights, '{}'::jsonb) = '{}'::jsonb;
