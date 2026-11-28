package com.navora.backend.controller;

import com.navora.backend.dto.*;
import com.navora.backend.service.ChatService;
import com.navora.backend.service.ChatStreamService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/chat")
@CrossOrigin(origins = "http://localhost:5173")
@SecurityRequirement(name = "bearerAuth")
public class ChatController {
    private final ChatService chatService;
    private final ChatStreamService chatStreamService;

    public ChatController(ChatService chatService, ChatStreamService chatStreamService) {
        this.chatService = chatService;
        this.chatStreamService = chatStreamService;
    }

    @PostMapping("/ask")
    public ResponseEntity<AskResponseDto> ask(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestBody AskRequestDto requestDto
            ) {
        return ResponseEntity.ok(chatService.ask(userDetails.getUsername(), requestDto));
    }

    @GetMapping("/sessions")
    public ResponseEntity<List<ChatSessionSummaryDto>> getSessions(@AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(chatService.getSessionsForUser(userDetails.getUsername()));
    }

    @GetMapping("/sessions/{sessionId}/messages")
    public ResponseEntity<List<ChatMessageDto>> getMessages(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable UUID sessionId
            ) {
        return ResponseEntity.ok(chatService.getMessagesForSession(userDetails.getUsername(), sessionId));
    }

    @PatchMapping("/sessions/{sessionId}")
    public ResponseEntity<ChatSessionSummaryDto> renameSession(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable UUID sessionId,
            @RequestBody RenameSessionRequestDto request
    ) {
        return ResponseEntity.ok(
                chatService.renameSession(userDetails.getUsername(), sessionId, request.title()));
    }

    @DeleteMapping("/sessions/{sessionId}")
    public ResponseEntity<Void> deleteSession(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable UUID sessionId
    ) {
        chatService.deleteSession(userDetails.getUsername(), sessionId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/ask/stream")
    public void askStream(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestBody AskRequestDto requestDto,
            HttpServletResponse response
    ) throws IOException {
        // Validation errors are thrown here, before streaming starts, so they come back as normal JSON errors
        PreparedChat prepared = chatService.prepareStream(userDetails.getUsername(), requestDto);

        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType("text/event-stream");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-cache");
        response.setHeader("X-Accel-Buffering", "no");

        OutputStream out = response.getOutputStream();
        chatStreamService.stream(prepared, (event, data) -> {
            try {
                out.write(("event: " + event + "\ndata: " + data + "\n\n").getBytes(StandardCharsets.UTF_8));
                out.flush();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        });
    }
}
