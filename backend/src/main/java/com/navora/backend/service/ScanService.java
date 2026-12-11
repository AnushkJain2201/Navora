package com.navora.backend.service;

import com.navora.backend.dto.*;
import com.navora.backend.entity.Scan;
import com.navora.backend.entity.User;
import com.navora.backend.repository.ScanRepository;
import com.navora.backend.repository.UserRepository;
import io.minio.errors.ErrorResponseException;
import org.springframework.stereotype.Service;

import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class ScanService {
    private final ImageStorageService imageStorageService;
    private final NearbyLandmarksService nearbyLandmarksService;
    private final VisionAiServiceClient visionAiServiceClient;
    private final ScanRepository scanRepository;
    private final UserRepository userRepository;

    public ScanService(ImageStorageService imageStorageService, NearbyLandmarksService nearbyLandmarksService, VisionAiServiceClient visionAiServiceClient, ScanRepository scanRepository, UserRepository userRepository) {
        this.imageStorageService = imageStorageService;
        this.nearbyLandmarksService = nearbyLandmarksService;
        this.visionAiServiceClient = visionAiServiceClient;
        this.scanRepository = scanRepository;
        this.userRepository = userRepository;
    }

    public ScanIdentifyResponseDto identify(String userEmail, MultipartFile image, double latitude, double longitude) throws Exception {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));

        String imageKey = imageStorageService.uploadImage(image);

        List<NearbyLandmarkDto> nearby = nearbyLandmarksService.findNearby(latitude, longitude, 5);

        List<AiLandmarkCandidateDto> candidates = nearby.stream()
                .map(l -> new AiLandmarkCandidateDto(l.id().toString(), l.name(), l.category(), l.description()))
                .toList();

        String imageBase64 = Base64.getEncoder().encodeToString(image.getBytes());

        AiIdentifiedLandmarkDto aiResult = visionAiServiceClient.identify(
                new AiScanIdentifyRequestDto(imageBase64, candidates)
        );

        UUID matchedLandmarkId = aiResult.matched() && aiResult.landmarkId() != null
                ? UUID.fromString(aiResult.landmarkId())
                : null;

        Set<String> nearbyIds = nearby.stream().map(l -> l.id().toString()).collect(Collectors.toSet());
        boolean fromPhoto = aiResult.matched() && aiResult.landmarkId() != null
                && !nearbyIds.contains(aiResult.landmarkId());

        Scan scan = new Scan(user, imageKey, matchedLandmarkId, aiResult.matched(),
                aiResult.landmarkName(), aiResult.specificFeature(), aiResult.generatedContext());
        scanRepository.save(scan);

        return new ScanIdentifyResponseDto(
                scan.getId(),
                aiResult.matched(),
                aiResult.landmarkName(),
                aiResult.specificFeature(),
                aiResult.generatedContext(),
                fromPhoto ? "photo" : "location"
        );
    }

    public List<ScanSummaryDto> getScansForUser(String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));

        return scanRepository.findByUserOrderByScannedAtDesc(user).stream()
                .map(scan -> new ScanSummaryDto(
                        scan.getId(),
                        scan.isMatched(),
                        scan.getLandmarkName(),
                        scan.getSpecificFeature(),
                        scan.getGeneratedContext(),
                        scan.getScannedAt()
                )).toList();
    }

    public Optional<ImageStorageService.StoredImage> getScanImage(String userEmail, UUID scanId) throws Exception {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));

        Optional<Scan> scan = scanRepository.findByIdAndUser(scanId, user);
        if (scan.isEmpty() || scan.get().getImageKey() == null) {
            return Optional.empty();
        }

        try {
            return Optional.of(imageStorageService.downloadImage(scan.get().getImageKey()));
        } catch (ErrorResponseException e) {
            String code = e.errorResponse().code();
            if ("NoSuchKey".equals(code) || "NoSuchObject".equals(code)) {
                return Optional.empty();
            }
            throw e;
        }
    }
}
