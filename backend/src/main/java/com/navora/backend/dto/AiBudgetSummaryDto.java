package com.navora.backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.Map;

// AiBudgetSummaryDto.java
public record AiBudgetSummaryDto(
        String currency,
        @JsonProperty("currency_assumed") Boolean currencyAssumed,
        Integer travelers,
        @JsonProperty("travelers_assumed") Boolean travelersAssumed,
        Map<String, Double> breakdown,
        @JsonProperty("estimated_total") Double estimatedTotal,
        @JsonProperty("per_person_total") Double perPersonTotal,
        Double budget,
        @JsonProperty("budget_per_person") Double budgetPerPerson,
        @JsonProperty("within_budget") Boolean withinBudget,
        Double shortfall,
        String note
) {}
