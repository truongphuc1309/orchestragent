-- What a person says about themselves. The picture itself is in the file storage, under
-- identity/avatars/<user id>/<avatar id>; no avatar = the web app draws two letters of the name.
ALTER TABLE users
    ADD COLUMN bio         TEXT NOT NULL DEFAULT '' CHECK (length(bio) <= 500),
    ADD COLUMN avatar_id   UUID,
    ADD COLUMN avatar_type TEXT CHECK (avatar_type IN ('image/png', 'image/jpeg', 'image/webp')),
    ADD CONSTRAINT users_avatar_complete CHECK ((avatar_id IS NULL) = (avatar_type IS NULL));
