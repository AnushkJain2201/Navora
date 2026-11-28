package com.navora.backend.dto;

import java.util.List;
import java.util.UUID;

public record PreparedChat(
        UUID sessionId,
        UUID userMessageId,
        boolean newSession,
        boolean firstMessage,
        String question,
        List<AiChatMessageDto> history
) {}
