package com.navora.backend.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.navora.backend.dto.AiAskRequestDto;
import com.navora.backend.dto.PreparedChat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

import java.io.UncheckedIOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeoutException;

@Service
public class ChatStreamService {

    @FunctionalInterface
    public interface EventSink {
        void send(String event, String data);
    }

    private static final Logger log = LoggerFactory.getLogger(ChatStreamService.class);
    private static final Duration IDLE_TIMEOUT = Duration.ofSeconds(60);

    private final WebClient webClient;
    private final ChatService chatService;
    private final ObjectMapper objectMapper;

    public ChatStreamService(WebClient.Builder builder,
                             @Value("${ai.service.url}") String aiServiceUrl,
                             ChatService chatService,
                             ObjectMapper objectMapper) {
        this.webClient = builder.baseUrl(aiServiceUrl).build();
        this.chatService = chatService;
        this.objectMapper = objectMapper;
    }

    private static class StreamState {
        final StringBuilder answer = new StringBuilder();
        List<String> sources = List.of();
        boolean completed = false;
    }

    public void stream(PreparedChat prepared, EventSink sink) {
        StreamState state = new StreamState();
        RuntimeException failure = null;

        try {
            sink.send("start", json(Map.of("sessionId", prepared.sessionId().toString())));

            webClient.post()
                    .uri("/ask/stream")
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.TEXT_EVENT_STREAM)
                    .bodyValue(new AiAskRequestDto(prepared.question(), prepared.history()))
                    .retrieve()
                    .bodyToFlux(new ParameterizedTypeReference<ServerSentEvent<String>>() {})
                    .timeout(IDLE_TIMEOUT)
                    .doOnNext(event -> handleAiEvent(event, state, sink))
                    .blockLast();
        } catch (RuntimeException e) {
            failure = e;
        }

        boolean clientGone = failure != null && hasCause(failure, UncheckedIOException.class);

        if (failure == null && state.completed && state.answer.length() > 0) {
            try {
                chatService.completeStream(prepared, state.answer.toString(), state.sources);
            } catch (RuntimeException e) {
                failure = e;
            }
        }

        if (failure != null || !state.completed || state.answer.length() == 0) {
            if (failure != null && !clientGone) {
                log.error("Chat stream failed", failure);
            } else if (failure == null) {
                log.warn("Chat stream ended without a complete answer");
            }
            rollback(prepared);
            if (!clientGone) {
                trySend(sink, "error", json(Map.of("message", userMessageFor(failure))));
            }
            return;
        }

        trySend(sink, "done", json(Map.of(
                "sessionId", prepared.sessionId().toString(),
                "sources", state.sources)));
    }

    private void handleAiEvent(ServerSentEvent<String> event, StreamState state, EventSink sink) {
        String type = event.event();
        String data = event.data();
        if (type == null || data == null) return;

        switch (type) {
            case "token" -> {
                String text = parse(data).path("t").asText("");
                if (!text.isEmpty()) {
                    state.answer.append(text);
                    sink.send("token", data);   // already JSON, forward as it is
                }
            }
            case "done" -> {
                List<String> sources = new ArrayList<>();
                parse(data).path("sources").forEach(node -> sources.add(node.asText()));
                state.sources = sources;
                state.completed = true;
            }
            case "error" -> throw new IllegalStateException("ai-service reported an error: " + data);
            default -> { }
        }
    }

    private void rollback(PreparedChat prepared) {
        try {
            chatService.abortStream(prepared);
        } catch (RuntimeException e) {
            log.error("Could not roll back a failed chat stream", e);
        }
    }

    private void trySend(EventSink sink, String event, String data) {
        try {
            sink.send(event, data);
        } catch (RuntimeException e) {
            log.debug("Client disconnected before the {} event", event);
        }
    }

    private String userMessageFor(RuntimeException failure) {
        if (failure != null && hasCause(failure, TimeoutException.class)) {
            return "The assistant took too long to respond. Please try again.";
        }
        return "Something went wrong on our side. Please try again.";
    }

    private static boolean hasCause(Throwable error, Class<? extends Throwable> type) {
        for (Throwable t = error; t != null; t = t.getCause()) {
            if (type.isInstance(t)) return true;
        }
        return false;
    }

    private JsonNode parse(String data) {
        try {
            return objectMapper.readTree(data);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Malformed event from ai-service", e);
        }
    }

    private String json(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }
}