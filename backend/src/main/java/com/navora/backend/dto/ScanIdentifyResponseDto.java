package com.navora.backend.dto;

import java.util.UUID;

public record ScanIdentifyResponseDto(
        UUID scanId,
        boolean matched,
        String landmarkName,
        String specificFeature,
        String generatedContext,
        String identifiedFrom
) {
}
