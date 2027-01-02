-- New signs from a co-owner stay hidden until an admin approves them.
-- NULL: nothing to approve. 'waiting': an admin has to look at it. 'returned': an admin sent it back with a note.
ALTER TABLE traffic_signs ADD COLUMN approval VARCHAR(20);
ALTER TABLE traffic_signs ADD CONSTRAINT chk_traffic_signs_approval
    CHECK (approval IS NULL OR (approval IN ('waiting', 'returned') AND NOT is_active));
