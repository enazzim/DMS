package com.prodev.dms.presentation.api;

import com.prodev.dms.application.drawing.AlreadyExistsException;
import com.prodev.dms.application.drawing.DrawingService;
import com.prodev.dms.domain.drawing.DrawingMasterRepository;
import com.prodev.dms.infrastructure.pdf.PdfLinearizationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/drawings")
@RequiredArgsConstructor
@Slf4j
public class DrawingController {

    private final DrawingService drawingService;
    private final PdfLinearizationService pdfLinearizationService;
    private final DrawingMasterRepository drawingMasterRepository;
    private final com.prodev.dms.infrastructure.pdf.PdfWatermarkService pdfWatermarkService;

    /**
     * [프론트엔드 실시간 벨리데이션용] 품번 중복 여부 확인 API
     */
    @GetMapping("/check-part-no")
    public ResponseEntity<Map<String, Boolean>> checkPartNo(@RequestParam("partNo") String partNo) {
        boolean exists = drawingMasterRepository.existsByPartNoAndDeletedAtIsNull(partNo);
        return ResponseEntity.ok(Map.of("exists", exists));
    }

    /**
     * 신규 도면 등록 API
     * 파일 파트("file")와 데이터 파트("data")를 함께 받습니다.
     */
    @PostMapping("/register")
    public ResponseEntity<?> registerDrawing(
            @Valid @RequestPart("data") DrawingRegisterRequest request,
            @RequestPart("file") MultipartFile file) {
        
        try {
            // 1. PDF 용량 최적화(선형화) 및 파일 저장
            String filePath = pdfLinearizationService.linearizeAndSave(file);
            Long fileSizeBytes = file.getSize();

            // 2. 마스터 및 이력 등록 트랜잭션 실행
            String masterId = drawingService.registerNewDrawing(
                    request.getPartNo(),
                    request.getPartName(),
                    request.getModelGroup(),
                    request.getDrawingType(),
                    filePath,
                    fileSizeBytes
            );

            return ResponseEntity.ok(Map.of("message", "도면이 성공적으로 등록되었습니다.", "masterId", masterId));

        } catch (AlreadyExistsException e) {
            log.warn("도면 등록 거부됨 (품번 중복): {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            log.error("도면 등록 중 서버 내부 오류 발생", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "도면 처리 중 오류가 발생했습니다."));
        }
    }

    @GetMapping
    public ResponseEntity<java.util.List<DrawingListResponse>> getDrawings() {
        java.util.List<DrawingListResponse> responses = drawingService.getAllLatestDrawings().stream()
                .map(DrawingListResponse::from)
                .collect(java.util.stream.Collectors.toList());
        return ResponseEntity.ok(responses);
    }

    @GetMapping("/deleted")
    public ResponseEntity<java.util.List<DrawingListResponse>> getDeletedDrawings() {
        java.util.List<DrawingListResponse> responses = drawingService.getDeletedDrawings().stream()
                .map(DrawingListResponse::from)
                .collect(java.util.stream.Collectors.toList());
        return ResponseEntity.ok(responses);
    }

    @GetMapping("/{id}/history")
    public ResponseEntity<java.util.List<DrawingHistoryResponse>> getDrawingHistory(@PathVariable("id") String id) {
        java.util.List<DrawingHistoryResponse> res = drawingService.getDrawingHistories(id)
                .stream().map(DrawingHistoryResponse::from).collect(java.util.stream.Collectors.toList());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/pdf/{partNo}")
    public ResponseEntity<org.springframework.core.io.Resource> getDrawingPdf(
            @PathVariable("partNo") String partNo,
            @RequestParam(value = "historyId", required = false) String historyId) {
        try {
            com.prodev.dms.domain.drawing.DrawingHistory history;
            if (historyId != null && !historyId.isEmpty()) {
                history = drawingService.getHistoryById(historyId);
            } else {
                history = drawingService.getLatestHistory(partNo);
            }
            java.nio.file.Path filePath = java.nio.file.Paths.get(history.getFilePath());
            
            boolean isDeleted = history.getDrawingMaster().getDeletedAt() != null;
            boolean isLatest = "Y".equals(history.getIsLatest());
            
            String watermarkText = null;
            if (isDeleted) {
                watermarkText = "삭제된 도면 - 사용 금지";
            } else if (!isLatest) {
                watermarkText = "과거 이력 문서 - 생산 투입 금지";
            }

            if (watermarkText != null) {
                byte[] watermarkedPdf = pdfWatermarkService.addWatermark(filePath.toString(), watermarkText);
                org.springframework.core.io.Resource resource = new org.springframework.core.io.ByteArrayResource(watermarkedPdf);
                return ResponseEntity.ok()
                        .contentType(org.springframework.http.MediaType.APPLICATION_PDF)
                        .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + partNo + ".pdf\"")
                        .body(resource);
            } else {
                org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(filePath.toUri());
                if (resource.exists() || resource.isReadable()) {
                    return ResponseEntity.ok()
                            .contentType(org.springframework.http.MediaType.APPLICATION_PDF)
                            .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + partNo + ".pdf\"")
                            .body(resource);
                } else {
                    return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
                }
            }
        } catch (Exception e) {
            log.error("PDF 다운로드 오류", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    @PostMapping("/{partNo}/revise")
    public ResponseEntity<?> reviseDrawing(
            @PathVariable("partNo") String partNo,
            @Valid @RequestPart("data") DrawingReviseRequest request,
            @RequestPart("file") MultipartFile file) {
        try {
            String filePath = pdfLinearizationService.linearizeAndSave(file);
            Long fileSizeBytes = file.getSize();

            String masterId = drawingService.reviseDrawing(
                    partNo, request.getChangeType(), request.getChangeReason(), filePath, fileSizeBytes);

            // 개정 완료 시 전체 단말기에 MAJOR/MINOR 여부와 관계없이 푸시 알림 전송 로직이 필요하다면 여기에 추가
            // (기존 구조에서는 별도의 Service로 분리되었을 수 있음)
            
            return ResponseEntity.ok(Map.of("message", "도면 개정이 완료되었습니다.", "masterId", masterId));
        } catch (Exception e) {
            log.error("도면 개정 중 오류", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{partNo}")
    public ResponseEntity<?> deleteDrawing(@PathVariable("partNo") String partNo) {
        try {
            drawingService.deleteDrawing(partNo);
            return ResponseEntity.ok(Map.of("message", "도면이 삭제 처리되었습니다."));
        } catch (Exception e) {
            log.error("도면 삭제 중 오류", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/{partNo}/promote")
    public ResponseEntity<?> promoteDrawing(@PathVariable("partNo") String partNo) {
        try {
            drawingService.promoteToProd(partNo);
            return ResponseEntity.ok(Map.of("message", "성공적으로 양산품으로 이관되었습니다."));
        } catch (Exception e) {
            log.error("양산 이관 중 오류", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/{id}/restore")
    public ResponseEntity<?> restoreDrawing(@PathVariable("id") String id) {
        try {
            drawingService.restoreDrawing(id);
            return ResponseEntity.ok(Map.of("message", "도면이 복구되었습니다."));
        } catch (Exception e) {
            log.error("복구 중 오류", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", e.getMessage()));
        }
    }

    public record DrawingInfoUpdateRequest(
            @jakarta.validation.constraints.NotBlank(message = "품번은 필수입니다.") String partNo,
            @jakarta.validation.constraints.NotBlank(message = "품명은 필수입니다.") String partName,
            @jakarta.validation.constraints.NotBlank(message = "기종은 필수입니다.") String modelGroup
    ) {}

    @PutMapping("/{id}/info")
    public ResponseEntity<?> updateDrawingInfo(@PathVariable("id") String id, @Valid @RequestBody DrawingInfoUpdateRequest request) {
        try {
            drawingService.updateDrawingInfo(id, request.partNo(), request.partName(), request.modelGroup());
            return ResponseEntity.ok(Map.of("message", "도면 정보가 성공적으로 수정되었습니다."));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            log.error("정보 수정 중 오류", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}/hard")
    public ResponseEntity<?> hardDeleteDrawing(@PathVariable("id") String id) {
        try {
            drawingService.hardDeleteDrawing(id);
            return ResponseEntity.ok(Map.of("message", "도면이 물리적으로 영구 삭제되었습니다."));
        } catch (Exception e) {
            log.error("영구 삭제 중 오류", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", e.getMessage()));
        }
    }
}
