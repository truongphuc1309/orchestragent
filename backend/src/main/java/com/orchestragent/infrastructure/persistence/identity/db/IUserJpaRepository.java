package com.orchestragent.infrastructure.persistence.identity.db;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Spring Data repository of identity.users; used only by {@link UserRepository}. */
interface IUserJpaRepository extends JpaRepository<UserEntity, UUID> {

    Optional<UserEntity> findByGoogleSubject(String googleSubject);

    /**
     * Inserts the account or refreshes its email, in one statement: two first sign-ins of the same Google account at
     * once must not both insert (a find-then-save would fail the second one on the unique subject). The name of an
     * existing account stays: the person may have changed it.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            INSERT INTO identity.users (id, google_subject, email, display_name, created_at, created_by,
                                        updated_at, updated_by)
            VALUES (:id, :subject, :email, :name, :createdAt, :by, :now, :by)
            ON CONFLICT (google_subject) DO UPDATE
               SET email = EXCLUDED.email, updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by""",
            nativeQuery = true)
    int upsert(@Param("id") UUID id, @Param("subject") String subject, @Param("email") String email,
               @Param("name") String name, @Param("createdAt") Instant createdAt, @Param("now") Instant now,
               @Param("by") String by);

    /** A null name or bio stays as it is, whatever another request writes at the same moment. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            UPDATE identity.users
               SET display_name = COALESCE(CAST(:name AS text), display_name), bio = COALESCE(CAST(:bio AS text), bio),
                   updated_at = :now, updated_by = :by
             WHERE id = :id""",
            nativeQuery = true)
    int updateProfile(@Param("id") UUID id, @Param("name") String name, @Param("bio") String bio,
                      @Param("now") Instant now, @Param("by") String by);

    /** Locks the row, so two picture changes at once cannot both read the same old picture. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from UserEntity u where u.id = :id")
    Optional<UserEntity> lockById(@Param("id") UUID id);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            update UserEntity u set u.avatarId = :avatarId, u.avatarType = :avatarType, u.updatedAt = :now,
                   u.updatedBy = :by
            where u.id = :id""")
    int updateAvatar(@Param("id") UUID id, @Param("avatarId") UUID avatarId, @Param("avatarType") String avatarType,
                     @Param("now") Instant now, @Param("by") String by);
}
