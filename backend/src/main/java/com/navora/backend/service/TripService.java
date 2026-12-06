package com.navora.backend.service;

import com.navora.backend.dto.*;
import com.navora.backend.entity.ItineraryDay;
import com.navora.backend.entity.ItineraryStop;
import com.navora.backend.entity.Trip;
import com.navora.backend.entity.User;
import com.navora.backend.repository.TripRepository;
import com.navora.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@Service
public class TripService {
    private final AiServiceClient aiServiceClient;
    private final UserRepository userRepository;
    private final TripRepository tripRepository;
    private final GeocodingService geocodingService;
    private final RouteOptimizerService routeOptimizerService;

    public TripService(AiServiceClient aiServiceClient, UserRepository userRepository, TripRepository tripRepository, GeocodingService geocodingService, RouteOptimizerService routeOptimizerService) {
        this.aiServiceClient = aiServiceClient;
        this.userRepository = userRepository;
        this.tripRepository = tripRepository;
        this.geocodingService = geocodingService;
        this.routeOptimizerService = routeOptimizerService;
    }

    public TripPlanResultDto planTrip(String userEmail, TripRequestDto tripRequestDto) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found."));

        AiTripPlanResponseDto aiResponse = aiServiceClient.generateTrip(tripRequestDto);

        if (aiResponse.itinerary() == null) {
            return new TripPlanResultDto(null, null, null, null, null,
                    aiResponse.clarificationMessage(), null);
        }

        Trip trip = new Trip(
                user,
                aiResponse.destination(),
                aiResponse.durationDays(),
                BigDecimal.valueOf(aiResponse.budget())
        );

        AiBudgetSummaryDto summary = aiResponse.budgetSummary();
        if (summary != null) {
            trip.setCurrency(normalizeCurrency(summary.currency()));
            trip.setTravelers(summary.travelers() != null && summary.travelers() > 0 ? summary.travelers() : 1);
            trip.setEstimatedTotal(summary.estimatedTotal() != null ? money(summary.estimatedTotal()) : null);
            trip.setWithinBudget(summary.withinBudget());
            trip.setBudgetNote(summary.note());
        }

        for (AiItineraryDayDto dayDto : aiResponse.itinerary()) {
            ItineraryDay day = new ItineraryDay(trip, dayDto.dayNumber(), null);
            day.setTheme(truncate(dayDto.theme(), 255));

            AiDayCostsDto c = dayDto.costs();
            if (c != null) {
                day.setCosts(money(c.accommodation()), money(c.food()),
                        money(c.localTransport()), money(c.entryFees()));
            }

            List<ItineraryStop> orderedStops = buildOptimizedStops(day, dayDto, aiResponse.destination());
            day.getStops().addAll(orderedStops);
            trip.getItineraryDays().add(day);
        }

        tripRepository.save(trip);

        return toResultDto(trip, toBudgetSummaryDto(summary));
    }

    private TripPlanResultDto toResultDto(Trip trip, BudgetSummaryDto budgetSummary) {
        List<ItineraryDayDto> dayDtos = trip.getItineraryDays().stream()
                .map(day -> new ItineraryDayDto(
                        day.getId(),
                        day.getDayNumber(),
                        day.getTheme(),
                        costsOf(day),
                        day.getStops().stream()
                                .map(stop -> new ItineraryStopDto(
                                        stop.getId(),
                                        stop.getLandmarkName(),
                                        stop.getDescription(),
                                        stop.getEstimatedDurationHours(),
                                        stop.getOrderIndex(),
                                        stop.getLatitude(),
                                        stop.getLongitude()))
                                .toList()))
                .toList();

        return new TripPlanResultDto(
                trip.getId(), trip.getCountry(), trip.getDurationDays(),
                trip.getBudget(), dayDtos, null, budgetSummary);
    }

    private CostsDto costsOf(ItineraryDay day) {
        if (day.getCostAccommodation() == null && day.getCostFood() == null
                && day.getCostLocalTransport() == null && day.getCostEntryFees() == null) {
            return null;
        }
        return new CostsDto(day.getCostAccommodation(), day.getCostFood(),
                day.getCostLocalTransport(), day.getCostEntryFees());
    }




    private List<ItineraryStop> buildOptimizedStops(ItineraryDay day, AiItineraryDayDto dayDto, String destination) {
        List<GeocodedStopDto> geocodedStops = new ArrayList<>();

        for (int i = 0; i < dayDto.stops().size(); i++) {
            final int stopIndex = i;
            AiItineraryStopDto stopDto = dayDto.stops().get(i);
            Optional<GeoCoordinateDto> coordinate =
                    geocodingService.geocode(stopDto.name() + ", " + destination);

            coordinate.ifPresent(coord ->
                    geocodedStops.add(new GeocodedStopDto(stopIndex, stopDto.name(), coord)));
        }

        List<ItineraryStop> stops = new ArrayList<>();

        if (geocodedStops.size() == dayDto.stops().size() && geocodedStops.size() > 1) {
            // Every stop geocoded successfully — safe to optimize
            List<GeocodedStopDto> optimizedOrder = routeOptimizerService.optimizeRoute(geocodedStops);

            int orderIndex = 0;
            for (GeocodedStopDto geocodedStop : optimizedOrder) {
                AiItineraryStopDto original = dayDto.stops().get(geocodedStop.originalIndex());
                stops.add(buildStop(day, original, orderIndex++, geocodedStop.coordinate()));
            }
        } else {
            // Some stops failed to geocode, or too few to optimize —
            // keep the AI's original order, but still attach any coordinates we DID get
            for (int i = 0; i < dayDto.stops().size(); i++) {
                final int stopIndex = i;
                AiItineraryStopDto stopDto = dayDto.stops().get(i);

                GeoCoordinateDto coordinate = geocodedStops.stream()
                        .filter(g -> g.originalIndex() == stopIndex)
                        .map(GeocodedStopDto::coordinate)
                        .findFirst()
                        .orElse(null);

                stops.add(buildStop(day, stopDto, i, coordinate));
            }
        }

        return stops;
    }

    private BudgetSummaryDto toBudgetSummaryDto(AiBudgetSummaryDto s) {
        if (s == null) return null;
        Map<String, Double> b = s.breakdown() != null ? s.breakdown() : Map.of();
        CostsDto breakdown = new CostsDto(
                money(b.get("accommodation")), money(b.get("food")),
                money(b.get("local_transport")), money(b.get("entry_fees")));

        return new BudgetSummaryDto(
                normalizeCurrency(s.currency()),
                Boolean.TRUE.equals(s.currencyAssumed()),
                s.travelers() != null && s.travelers() > 0 ? s.travelers() : 1,
                Boolean.TRUE.equals(s.travelersAssumed()),
                breakdown,
                money(s.estimatedTotal()), money(s.perPersonTotal()),
                money(s.budget()), money(s.budgetPerPerson()),
                !Boolean.FALSE.equals(s.withinBudget()),
                money(s.shortfall()),
                s.note());
    }

    private static BigDecimal money(Double value) {
        if (value == null || value.isNaN() || value.isInfinite()) return BigDecimal.ZERO;
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }

    private static String normalizeCurrency(String currency) {
        if (currency == null || currency.trim().length() != 3) return "INR";
        return currency.trim().toUpperCase();
    }

    private static String truncate(String value, int max) {
        if (value == null) return null;
        return value.length() <= max ? value : value.substring(0, max);
    }

    private ItineraryStop buildStop(ItineraryDay day, AiItineraryStopDto stopDto, int orderIndex, GeoCoordinateDto coordinateDto) {
        ItineraryStop stop = new ItineraryStop(
                day,
                stopDto.name(),
                stopDto.description(),
                stopDto.estimatedDurationHours() != null
                        ? BigDecimal.valueOf(stopDto.estimatedDurationHours())
                        : null,
                orderIndex
        );
        if (coordinateDto != null) {
            stop.setLatitude(BigDecimal.valueOf(coordinateDto.latitude()));
            stop.setLongitude(BigDecimal.valueOf(coordinateDto.longitude()));
        }
        return stop;
    }

    @Transactional(readOnly = true)
    public List<TripSummaryDto> getTripsForUser(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated use not found."));

        return tripRepository.findByUserOrderByCreatedAtDesc(user).stream()
                .map(trip -> new TripSummaryDto(
                        trip.getId(), trip.getCountry(), trip.getDurationDays(), trip.getBudget(),
                        trip.getCurrency(), trip.getTravelers(), trip.getEstimatedTotal(),
                        trip.getWithinBudget(), trip.getCreatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public Optional<TripPlanResultDto> getTrip(String userEmail, UUID tripId) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found."));

        return tripRepository.findByIdAndUser(tripId, user)
                .map(trip -> toResultDto(trip, savedBudgetSummary(trip)));
    }

    @Transactional
    public boolean deleteTrip(String userEmail, UUID tripId) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found."));

        Optional<Trip> trip = tripRepository.findByIdAndUser(tripId, user);
        trip.ifPresent(tripRepository::delete);
        return trip.isPresent();
    }

    private BudgetSummaryDto savedBudgetSummary(Trip trip) {
        if (trip.getEstimatedTotal() == null) {
            return null; // planned before cost estimates existed
        }

        BigDecimal stay = BigDecimal.ZERO, food = BigDecimal.ZERO,
                transport = BigDecimal.ZERO, entry = BigDecimal.ZERO;
        for (ItineraryDay day : trip.getItineraryDays()) {
            stay = stay.add(nz(day.getCostAccommodation()));
            food = food.add(nz(day.getCostFood()));
            transport = transport.add(nz(day.getCostLocalTransport()));
            entry = entry.add(nz(day.getCostEntryFees()));
        }

        int travelers = trip.getTravelers() != null && trip.getTravelers() > 0 ? trip.getTravelers() : 1;
        BigDecimal total = trip.getEstimatedTotal();
        BigDecimal budget = trip.getBudget();
        boolean within = !Boolean.FALSE.equals(trip.getWithinBudget());
        BigDecimal shortfall = within ? BigDecimal.ZERO : total.subtract(budget).max(BigDecimal.ZERO);

        return new BudgetSummaryDto(
                trip.getCurrency(), false, travelers, false,
                new CostsDto(stay, food, transport, entry),
                total,
                total.divide(BigDecimal.valueOf(travelers), 2, RoundingMode.HALF_UP),
                budget,
                budget.divide(BigDecimal.valueOf(travelers), 2, RoundingMode.HALF_UP),
                within, shortfall, trip.getBudgetNote());
    }

    private static BigDecimal nz(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
