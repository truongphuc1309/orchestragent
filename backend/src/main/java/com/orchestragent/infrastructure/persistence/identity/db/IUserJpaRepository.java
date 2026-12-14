package com.orchestragent.infrastructure.persistence.identity.db;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of identity.users; used only by {@link UserRepository}. */
interface IUserJpaRepository extends JpaRepository<UserEntity, UUID> {

    Optional<UserEntity> findByGoogleSubject(String googleSubject);

    /**
     * Inserts the account or refreshes its email and name, in one statement: two first sign-ins of the same Google
     * account at once must not both insert (a find-then-save would fail the second one on the unique subject).
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO identity.users (id, google_subject, email, display_name, created_at, created_by,
                                        updated_at, updated_by)
            VALUES (:id, :subject, :email, :name, :createdAt, :by, :now, :by)
            ON CONFLICT (google_subject) DO UPDATE
               SET email = EXCLUDED.email, display_name = EXCLUDED.display_name,
                   updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by""",
            nativeQuery = true)
    int upsert(@Param("id") UUID id, @Param("subject") String subject, @Param("email") String email,
               @Param("name") String name, @Param("createdAt") Instant createdAt, @Param("now") Instant now,
               @Param("by") String by);
}
