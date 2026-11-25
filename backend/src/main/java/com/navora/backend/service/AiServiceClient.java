package com.navora.backend.service;

import com.navora.backend.dto.AiTripPlanResponseDto;
import com.navora.backend.dto.TripRequestDto;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.Exceptions;

import java.time.Duration;
import java.util.concurrent.TimeoutException;

@Service
public class AiServiceClient {

    private final WebClient webClient;

    public AiServiceClient(@Value("${ai.service.url}") String aiServiceUrl) {
        this.webClient = WebClient.builder()
                .baseUrl(aiServiceUrl)
                .build();
    }

    public AiTripPlanResponseDto generateTrip(TripRequestDto request) {
        try {
            return webClient.post()
                    .uri("/generate")
                    .bodyValue(request)
                    .retrieve()
                    .bodyToMono(AiTripPlanResponseDto.class)
                    .timeout(Duration.ofSeconds(150))
                    .block();
        } catch (RuntimeException e) {
            if (Exceptions.unwrap(e) instanceof TimeoutException) {
                throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT,
                        "Planning your trip took too long. Please try again.");
            }
            throw e;
        }
    }
}
