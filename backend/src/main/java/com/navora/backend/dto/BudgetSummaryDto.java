package com.navora.backend.dto;

import java.math.BigDecimal;

public record BudgetSummaryDto(
        String currency, boolean currencyAssumed,
        int travelers, boolean travelersAssumed,
        CostsDto breakdown,
        BigDecimal estimatedTotal, BigDecimal perPersonTotal,
        BigDecimal budget, BigDecimal budgetPerPerson,
        boolean withinBudget, BigDecimal shortfall, String note
) {}
