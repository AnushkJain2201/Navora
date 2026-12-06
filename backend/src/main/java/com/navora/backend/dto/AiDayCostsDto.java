package com.navora.backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

// AiDayCostsDto.java
public record AiDayCostsDto(
        Double accommodation,
        Double food,
        @JsonProperty("local_transport") Double localTransport,
        @JsonProperty("entry_fees") Double entryFees
) {}
