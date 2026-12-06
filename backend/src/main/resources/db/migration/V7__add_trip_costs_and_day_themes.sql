ALTER TABLE trips
    ADD COLUMN currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    ADD COLUMN travelers INT NOT NULL DEFAULT 1,
    ADD COLUMN estimated_total NUMERIC(12, 2),
    ADD COLUMN within_budget BOOLEAN,
    ADD COLUMN budget_note TEXT;

ALTER TABLE itinerary_days
    ADD COLUMN theme VARCHAR(255),
    ADD COLUMN cost_accommodation NUMERIC(12, 2),
    ADD COLUMN cost_food NUMERIC(12, 2),
    ADD COLUMN cost_local_transport NUMERIC(12, 2),
    ADD COLUMN cost_entry_fees NUMERIC(12, 2);