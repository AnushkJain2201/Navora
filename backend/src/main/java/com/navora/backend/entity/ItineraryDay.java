package com.navora.backend.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.UuidGenerator;

import java.math.BigDecimal;
import java.util.UUID;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "itinerary_days")
public class ItineraryDay {

    @Id
    @UuidGenerator
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    @Column(name = "day_number", nullable = false)
    private Integer dayNumber;

    @Column(name = "visit_date")
    private LocalDate visitDate;

    @Column(length = 255)
    private String theme;

    @Column(name = "cost_accommodation")
    private BigDecimal costAccommodation;

    @Column(name = "cost_food")
    private BigDecimal costFood;

    @Column(name = "cost_local_transport")
    private BigDecimal costLocalTransport;

    @Column(name = "cost_entry_fees")
    private BigDecimal costEntryFees;

    @OneToMany(mappedBy = "itineraryDay", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<ItineraryStop> stops = new ArrayList<>();

    protected ItineraryDay() {}

    public void setCosts(BigDecimal accommodation, BigDecimal food,
                         BigDecimal localTransport, BigDecimal entryFees) {
        this.costAccommodation = accommodation;
        this.costFood = food;
        this.costLocalTransport = localTransport;
        this.costEntryFees = entryFees;
    }

    public ItineraryDay(Trip trip, Integer dayNumber, LocalDate visitDate) {
        this.trip = trip;
        this.dayNumber = dayNumber;
        this.visitDate = visitDate;
    }

    public String getTheme() {
        return theme;
    }

    public void setTheme(String theme) {
        this.theme = theme;
    }

    public BigDecimal getCostAccommodation() {
        return costAccommodation;
    }

    public void setCostAccommodation(BigDecimal costAccommodation) {
        this.costAccommodation = costAccommodation;
    }

    public BigDecimal getCostFood() {
        return costFood;
    }

    public void setCostFood(BigDecimal costFood) {
        this.costFood = costFood;
    }

    public BigDecimal getCostLocalTransport() {
        return costLocalTransport;
    }

    public void setCostLocalTransport(BigDecimal costLocalTransport) {
        this.costLocalTransport = costLocalTransport;
    }

    public BigDecimal getCostEntryFees() {
        return costEntryFees;
    }

    public void setCostEntryFees(BigDecimal costEntryFees) {
        this.costEntryFees = costEntryFees;
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Trip getTrip() {
        return trip;
    }

    public void setTrip(Trip trip) {
        this.trip = trip;
    }

    public Integer getDayNumber() {
        return dayNumber;
    }

    public void setDayNumber(Integer dayNumber) {
        this.dayNumber = dayNumber;
    }

    public LocalDate getVisitDate() {
        return visitDate;
    }

    public void setVisitDate(LocalDate visitDate) {
        this.visitDate = visitDate;
    }

    public List<ItineraryStop> getStops() {
        return stops;
    }

    public void setStops(List<ItineraryStop> stops) {
        this.stops = stops;
    }
}
