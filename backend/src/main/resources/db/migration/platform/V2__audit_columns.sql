-- Spring Modulith writes this table with its own statements, which do not know these columns: defaults and a trigger
-- fill them. Only the system ever writes here.
ALTER TABLE event_publication
    ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN created_by TEXT        NOT NULL DEFAULT 'system',
    ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN updated_by TEXT        NOT NULL DEFAULT 'system';

CREATE FUNCTION set_updated_at() RETURNS trigger
    LANGUAGE plpgsql AS
$$
BEGIN
    NEW.updated_at := clock_timestamp();
    RETURN NEW;
END
$$;

CREATE TRIGGER event_publication_updated_at
    BEFORE UPDATE ON event_publication
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
