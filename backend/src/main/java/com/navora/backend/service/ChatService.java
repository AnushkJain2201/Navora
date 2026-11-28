package com.navora.backend.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.navora.backend.dto.*;
import com.navora.backend.entity.ChatMessage;
import com.navora.backend.entity.ChatSession;
import com.navora.backend.entity.User;
import com.navora.backend.repository.ChatMessageRepository;
import com.navora.backend.repository.ChatSessionRepository;
import com.navora.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class ChatService {
    private static final int MAX_HISTORY_MESSAGES = 6;
    private static final int TITLE_MAX_LENGTH = 60;
    private static final int MAX_QUESTION_LENGTH = 2000;

    private final ChatSessionRepository chatSessionRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final UserRepository userRepository;
    private final RagAiServiceClient ragAiServiceClient;
    private final ObjectMapper objectMapper;

    public ChatService(ChatSessionRepository chatSessionRepository, ChatMessageRepository chatMessageRepository, UserRepository userRepository, RagAiServiceClient ragAiServiceClient, ObjectMapper objectMapper) {
        this.chatSessionRepository = chatSessionRepository;
        this.chatMessageRepository = chatMessageRepository;
        this.userRepository = userRepository;
        this.ragAiServiceClient = ragAiServiceClient;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public AskResponseDto ask(String userEmail, AskRequestDto requestDto) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found."));

        ChatSession session = resolveSession(user, requestDto.sessionId());
        boolean isFirstMessage = session.getMessages().isEmpty();

        List<AiChatMessageDto> history = buildHistoryForAi(session);

        chatMessageRepository.save(new ChatMessage(session, "user", requestDto.question()));

        AiAskResponseDto aiAskResponseDto = ragAiServiceClient.ask(new AiAskRequestDto(requestDto.question(), history));

        ChatMessage assistant = new ChatMessage(session, "assistant", aiAskResponseDto.answer());
        assistant.setSources(writeSources(aiAskResponseDto.sources()));
        chatMessageRepository.save(assistant);

        if(isFirstMessage) {
            session.setTitle(generateTitle(requestDto.question()));
            chatSessionRepository.save(session);
        }

        return new AskResponseDto(session.getId(), aiAskResponseDto.answer(), aiAskResponseDto.sources());
    }

    private ChatSession resolveSession(User user, UUID sessionId) {
        if(sessionId == null) {
            ChatSession newSession = new ChatSession(user);
            return chatSessionRepository.save(newSession);
        }

        ChatSession session = chatSessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Chat session not found."));

        if(!session.getUser().getId().equals(user.getId())) {
            throw new IllegalArgumentException("Chat session does not belong to this user.");
        }

        return session;
    }

    private List<AiChatMessageDto> buildHistoryForAi(ChatSession session) {
        List<ChatMessage> messages = chatMessageRepository.findBySessionOrderByCreatedAtAsc(session);

        int fromIndex = Math.max(0, messages.size() - MAX_HISTORY_MESSAGES);

        return messages.subList(fromIndex, messages.size()).stream()
                .map(m -> new AiChatMessageDto(m.getRole(), m.getContent()))
                .toList();
    }

    private String generateTitle(String firstQuestion) {
        String trimmed = firstQuestion.trim();
        if (trimmed.length() <= TITLE_MAX_LENGTH) {
            return trimmed;
        }
        return trimmed.substring(0, TITLE_MAX_LENGTH).trim() + "...";
    }

    public List<ChatSessionSummaryDto> getSessionsForUser(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found."));

        return chatSessionRepository.findByUserOrderByCreatedAtDesc(user).stream()
                .map(s -> new ChatSessionSummaryDto(s.getId(), s.getTitle(), s.getCreatedAt()))
                .toList();
    }

    public List<ChatMessageDto> getMessagesForSession(String userEmail, UUID sessionId) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found."));

        ChatSession session = chatSessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Chat session not found."));

        if(!session.getUser().getId().equals(user.getId())) {
            throw  new IllegalArgumentException("Chat session do not belong to this user.");
        }

        return chatMessageRepository.findBySessionOrderByCreatedAtAsc(session).stream()
                .map(m -> new ChatMessageDto(m.getId(), m.getRole(), m.getContent(), m.getCreatedAt(), readSources(m.getSources())))
                .toList();
    }

    private static final int RENAME_MAX_LENGTH = 100;

    private ChatSession findOwnedSession(String userEmail, UUID sessionId) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));

        return chatSessionRepository.findById(sessionId)
                .filter(s -> s.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found."));
    }

    @Transactional
    public ChatSessionSummaryDto renameSession(String userEmail, UUID sessionId, String newTitle) {
        ChatSession session = findOwnedSession(userEmail, sessionId);

        String title = newTitle == null ? "" : newTitle.trim().replaceAll("\\s+", " ");
        if (title.isEmpty()) {
            throw new IllegalArgumentException("Please enter a name for the conversation.");
        }
        if (title.length() > RENAME_MAX_LENGTH) {
            title = title.substring(0, RENAME_MAX_LENGTH).trim();
        }

        session.setTitle(title);
        chatSessionRepository.save(session);
        return new ChatSessionSummaryDto(session.getId(), session.getTitle(), session.getCreatedAt());
    }

    @Transactional
    public void deleteSession(String userEmail, UUID sessionId) {
        chatSessionRepository.delete(findOwnedSession(userEmail, sessionId));
    }

    @Transactional
    public PreparedChat prepareStream(String userEmail, AskRequestDto requestDto) {
        String question = requestDto.question() == null ? "" : requestDto.question().trim();
        if (question.isEmpty()) {
            throw new IllegalArgumentException("Please type a question first.");
        }
        if (question.length() > MAX_QUESTION_LENGTH) {
            throw new IllegalArgumentException("Please keep your question under " + MAX_QUESTION_LENGTH + " characters.");
        }

        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found."));

        boolean newSession = requestDto.sessionId() == null;
        ChatSession session = resolveSession(user, requestDto.sessionId());
        boolean firstMessage = session.getMessages().isEmpty();

        List<AiChatMessageDto> history = buildHistoryForAi(session);   // before saving this question
        ChatMessage saved = chatMessageRepository.save(new ChatMessage(session, "user", question));

        return new PreparedChat(session.getId(), saved.getId(), newSession, firstMessage, question, history);
    }

    @Transactional
    public void completeStream(PreparedChat prepared, String answer, List<String> sources) {
        ChatSession session = chatSessionRepository.findById(prepared.sessionId())
                .orElseThrow(() -> new IllegalStateException("Chat session disappeared during streaming."));

        ChatMessage assistant = new ChatMessage(session, "assistant", answer);
        assistant.setSources(writeSources(sources));
        chatMessageRepository.save(assistant);

        if (prepared.firstMessage()) {
            session.setTitle(generateTitle(prepared.question()));
            chatSessionRepository.save(session);
        }
    }

    @Transactional
    public void abortStream(PreparedChat prepared) {
        if (prepared.newSession()) {
            chatSessionRepository.deleteById(prepared.sessionId());   // the new session only held this question
        } else {
            chatMessageRepository.deleteById(prepared.userMessageId());
        }
    }

    private String writeSources(List<String> sources) {
        try {
            return objectMapper.writeValueAsString(sources == null ? List.of() : sources);
        } catch (JsonProcessingException e) {
            return "[]";
        }
    }

    private List<String> readSources(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (JsonProcessingException e) {
            return List.of();
        }
    }


}
