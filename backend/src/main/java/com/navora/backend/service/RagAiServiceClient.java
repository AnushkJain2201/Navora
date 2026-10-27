package com.navora.backend.service;

import com.navora.backend.dto.AiAskRequestDto;
import com.navora.backend.dto.AiAskResponseDto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.Exceptions;

import java.time.Duration;
import java.util.concurrent.TimeoutException;

@Service
public class RagAiServiceClient {
    private final WebClient webClient;

    public RagAiServiceClient(WebClient.Builder webClientBuilder, @Value("${ai.service.url}") String aiServiceUrl) {
        this.webClient = webClientBuilder.baseUrl(aiServiceUrl).build();
    }

    public AiAskResponseDto ask(AiAskRequestDto request) {
        try {
            return webClient.post()
                    .uri("/ask")
                    .bodyValue(request)
                    .retrieve()
                    .bodyToMono(AiAskResponseDto.class)
                    .timeout(Duration.ofSeconds(100))
                    .block();
        } catch (RuntimeException e) {
            if (Exceptions.unwrap(e) instanceof TimeoutException) {
                throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT,
                        "The assistant took too long to respond. Please try again.");
            }
            throw e;
        }
    }
}
