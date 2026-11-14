package com.orchestragent.agent.infrastructure.adapter.out.storage;

import com.orchestragent.agent.application.port.AgentAvatarStorage;
import com.orchestragent.agent.domain.AgentId;
import com.orchestragent.platform.storage.ObjectStorage;
import com.orchestragent.platform.storage.ObjectStorage.StoredObject;
import com.orchestragent.shared.image.Avatar;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Agent pictures as objects {@code agent/avatars/{agentId}/{avatarId}} in the shared object storage. */
@Component
class ObjectStorageAgentAvatarStorage implements AgentAvatarStorage {

    private static final Logger log = LoggerFactory.getLogger(ObjectStorageAgentAvatarStorage.class);

    private final ObjectStorage storage;

    ObjectStorageAgentAvatarStorage(ObjectStorage storage) {
        this.storage = storage;
    }

    static String key(AgentId agentId, Avatar avatar) {
        return "agent/avatars/" + agentId.value() + "/" + avatar.id();
    }

    @Override
    public void store(AgentId agentId, Avatar avatar, byte[] content) {
        storage.put(key(agentId, avatar), content, avatar.type().mediaType());
    }

    @Override
    public Optional<byte[]> load(AgentId agentId, Avatar avatar) {
        return storage.get(key(agentId, avatar)).map(StoredObject::content);
    }

    @Override
    public void discard(AgentId agentId, Avatar avatar) {
        try {
            storage.delete(key(agentId, avatar));
        } catch (RuntimeException e) {
            log.warn("Could not delete the unused agent picture {}: {}", key(agentId, avatar), e.toString());
        }
    }
}
