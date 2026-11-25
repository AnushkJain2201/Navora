package com.navora.backend.dto;

import java.math.BigDecimal;

public record CostsDto(BigDecimal accommodation, BigDecimal food,
                       BigDecimal localTransport, BigDecimal entryFees) {}
