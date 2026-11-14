package com.orchestragent.agent.application.port;

import com.orchestragent.agent.domain.AgentId;
import com.orchestragent.shared.image.Avatar;
import java.util.Optional;

/** Where agent pictures are kept (object storage). The agent row only keeps the picture's ID and format. */
public interface AgentAvatarStorage {

    /** Stores the picture. Throws when the storage cannot be reached; nothing is stored then. */
    void store(AgentId agentId, Avatar avatar, byte[] content);

    /** The bytes of the picture; empty when they are not (or no longer) stored. */
    Optional<byte[]> load(AgentId agentId, Avatar avatar);

    /**
     * Deletes the picture if it is there. Best effort: never throws, because the picture is already unused when
     * this is called; a failure is logged and leaves an orphaned object behind.
     */
    void discard(AgentId agentId, Avatar avatar);
}
