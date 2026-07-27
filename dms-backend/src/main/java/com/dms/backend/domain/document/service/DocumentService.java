package com.dms.backend.domain.document.service;

import com.dms.backend.domain.document.dto.*;
import com.dms.backend.domain.document.entity.*;
import com.dms.backend.domain.document.enums.*;
import com.dms.backend.domain.document.repository.*;
import com.dms.backend.global.exception.CustomException;
import com.dms.backend.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.File;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final DrawingDetailRepository drawingDetailRepository;
    private final DrawingBomRepository drawingBomRepository;
    private final DocumentAuditLogRepository auditLogRepository;

    @Transactional
    public DocumentResponse createDocument(DocumentCreateRequest request) {
        log.info("Creating or updating document: docNumber={}, docType={}", request.getDocNumber(), request.getDocType());

        // 버전 명칭 자동 포맷팅 및 접두어 보정 로직
        String finalRevision = request.getRevision();
        if (finalRevision == null || finalRevision.trim().isEmpty()) {
            finalRevision = "V1-1";
        }
        finalRevision = finalRevision.trim();

        if (request.getTitle().contains("[양산확정]")) {
            if (!finalRevision.startsWith("양산")) {
                String cleanRev = finalRevision.replace("개발", "").replace("양산", "").trim();
                // 실무 양산 개정 사양에 따라 마이너 버전(V1-1, V1-2)을 그대로 보존함
                finalRevision = "양산" + cleanRev;
            }
        } else {
            // 개발/시제품 단계일 경우
            String cleanRev = finalRevision.replace("개발", "").replace("양산", "").trim();
            
            // 만약 하이픈이 없는 상태(예: V1)이거나, 기존에 "양산" 접두사가 붙어 있었던 경우
            // ➔ 과거 개발 버전 이력이 존재했는지 감사 로그를 역추적해 계승함!
            if (!cleanRev.contains("-") || finalRevision.startsWith("양산")) {
                Optional<Document> existingOpt = documentRepository.findByDocNumber(request.getDocNumber());
                if (existingOpt.isPresent()) {
                    // 직전의 도면 상세 차수를 조회하여 양산이었는지 확인
                    Optional<DrawingDetail> prevDetailOpt = drawingDetailRepository.findByDocument_DocumentId(existingOpt.get().getDocumentId());
                    String prevRevision = prevDetailOpt.isPresent() ? prevDetailOpt.get().getRevision() : "";
                    
                    if (prevRevision != null && prevRevision.startsWith("양산")) {
                        // 💡 [양산 후 개발품 수정 기안 조건]: 메이저 차수를 1 올린 개발 차수의 첫번째 버전(-1)으로 승계! (예: 양산V1-2 -> 개발V2-1)
                        String cleanPrev = prevRevision.replace("양산", "").trim(); // V1-2 또는 V1
                        String baseMajor = "V1";
                        if (cleanPrev.contains("-")) {
                            baseMajor = cleanPrev.split("-")[0];
                        } else {
                            baseMajor = cleanPrev;
                        }
                        
                        try {
                            int majorNum = Integer.parseInt(baseMajor.replace("V", ""));
                            cleanRev = "V" + (majorNum + 1) + "-1"; // V2-1
                        } catch (NumberFormatException e) {
                            cleanRev = "V2-1";
                        }
                    } else {
                        // 직전이 양산이 아니었을 때는 기존 로직대로 이전 개발 마이너 차수 계승 (개발V1-3 -> 개발V1-4)
                        List<DocumentAuditLog> logs = auditLogRepository.findByDocumentIdOrderByCreatedAtDesc(existingOpt.get().getDocumentId());
                        String latestDevRev = null;
                        for (DocumentAuditLog logItem : logs) {
                            String reason = logItem.getReason();
                            if (reason != null && reason.contains("[개발V")) {
                                int startIdx = reason.indexOf("[개발V");
                                int endIdx = reason.indexOf("]", startIdx);
                                if (endIdx != -1) {
                                    latestDevRev = reason.substring(startIdx + 1, endIdx); // 예: 개발V1-3
                                    break;
                                }
                            }
                        }
                        
                        if (latestDevRev != null) {
                            String cleanLatest = latestDevRev.replace("개발", "").trim(); // V1-3
                            if (cleanLatest.contains("-")) {
                                String[] parts = cleanLatest.split("-");
                                try {
                                    int minor = Integer.parseInt(parts[1]);
                                    cleanRev = parts[0] + "-" + (minor + 1); // V1-4
                                } catch (NumberFormatException e) {
                                    cleanRev = cleanLatest + "-1";
                                }
                            } else {
                                cleanRev = cleanLatest + "-1";
                            }
                        } else {
                            if (!cleanRev.contains("-")) {
                                cleanRev = cleanRev + "-1";
                            }
                        }
                    }
                } else {
                    if (!cleanRev.contains("-")) {
                        cleanRev = cleanRev + "-1";
                    }
                }
            }
            finalRevision = "개발" + cleanRev;
        }

        Optional<Document> existingDocOpt = documentRepository.findByDocNumber(request.getDocNumber());
        if (existingDocOpt.isPresent()) {
            Document document = existingDocOpt.get();
            log.info("Document number already exists. Updating existing document ID #{}", document.getDocumentId());

            // 💡 [일반 문서 결재 상태 가드레일]: 일반 문서이면서 결재선이 상신되었거나 완료된 경우 직접 수정 전면 차단
            boolean isGeneralDoc = (document.getDocType() == DocType.INTERNAL || document.getDocType() == DocType.EXTERNAL) &&
                                   (request.getPartName() == null || request.getPartName().trim().isEmpty()) &&
                                   (request.getPartNumber() == null || request.getPartNumber().trim().isEmpty());
            
            if (isGeneralDoc && 
               (document.getApprovalStatus() == com.dms.backend.domain.document.enums.ApprovalStatus.UNDER_REVIEW || 
                document.getApprovalStatus() == com.dms.backend.domain.document.enums.ApprovalStatus.APPROVED)) {
                throw new CustomException(
                        ErrorCode.INVALID_INPUT_VALUE,
                        "결재가 진행 중이거나 이미 완료된 일반 문서는 수정이 불가능합니다."
                );
            }

            // 💡 [결재 상태 가드레일]: 사내 도면(INTERNAL)이 결재 진행 중(UNDER_REVIEW)이거나 승인이 끝난(APPROVED/ACTIVE) 경우 직접 수정 차단
            // 단, (1) 개정 차수(revision)가 기존과 다른 "정식 개정(Revision Up)"이거나,
            // (2) 제목(title) 및 수신구분(docType)이 일치하여 오직 사내 품번/품명만 단독 보정하려는 경우에는 차단하지 않고 허용함.
            String currentRevision = drawingDetailRepository.findByDocument_DocumentId(document.getDocumentId())
                    .map(DrawingDetail::getRevision).orElse("");
            boolean isSameRevision = currentRevision.trim().equalsIgnoreCase(finalRevision.trim());

            boolean isTitleSame = document.getTitle().trim().equalsIgnoreCase(request.getTitle().trim());
            boolean isDocTypeSame = document.getDocType() == request.getDocType();
            boolean isPartInfoOnlyModification = isTitleSame && isDocTypeSame;

            if (isSameRevision && !isPartInfoOnlyModification && document.getDocType() == DocType.INTERNAL && 
               (document.getApprovalStatus() == com.dms.backend.domain.document.enums.ApprovalStatus.UNDER_REVIEW || 
                document.getApprovalStatus() == com.dms.backend.domain.document.enums.ApprovalStatus.APPROVED || 
                document.getLifecycleStatus() == com.dms.backend.domain.document.enums.LifecycleStatus.ACTIVE)) {
                throw new CustomException(
                        ErrorCode.INVALID_INPUT_VALUE,
                        "결재가 진행 중이거나 이미 최종 승인이 완료된 사내 도면은 동일 버전 내에서 제원을 직접 수정할 수 없습니다. " +
                        "(단, 사내 품번/품명의 단독 오타 수정은 허용되며, 도면 제원 수정은 개정(Revision Up)을 통해서만 가능합니다.)"
                );
            }

            // 💡 [비즈니스 가드레일]: 양산 상태에서 개발로 되돌려 수정하려는 시도 감지 및 차단
            boolean isMovingToDev = !request.getTitle().contains("[양산확정]");
            boolean isCurrentlyMassProd = (document.getLifecycleStatus() == LifecycleStatus.ACTIVE);

            if (isCurrentlyMassProd && isMovingToDev) {
                List<DocumentAuditLog> logs = auditLogRepository.findByDocumentIdOrderByCreatedAtDesc(document.getDocumentId());
                int massProdLogCount = 0;
                for (DocumentAuditLog logItem : logs) {
                    String reason = logItem.getReason();
                    if (reason != null && reason.contains("[양산")) {
                        massProdLogCount++;
                    }
                }

                DrawingDetail currentDetail = drawingDetailRepository.findByDocument_DocumentId(document.getDocumentId()).orElse(null);
                String currentRev = (currentDetail != null) ? currentDetail.getRevision() : "";
                
                boolean hasMultipleMassProdLogs = (massProdLogCount >= 2);
                boolean isAlreadyRevisedMassProd = (currentRev != null && currentRev.startsWith("양산") && currentRev.contains("-"));

                if (hasMultipleMassProdLogs || isAlreadyRevisedMassProd) {
                    log.warn("Access Denied: Attempted to revert revised mass production drawing #{} ({}) to development stage.", 
                            document.getDocumentId(), currentRev);
                    throw new CustomException(
                            ErrorCode.INVALID_INPUT_VALUE,
                            "양산 확정 및 후속 개정이 이미 완료된 도면은 시제품 개발 단계로 되돌려 수정할 수 없습니다. " +
                            "해당 도면 수정은 반드시 정식 양산 개정 절차(ECO)를 사용해 주십시오."
                    );
                }
            }

            // 1. 도면 대표 엔티티 업데이트 (버전 격상)
            document.setTitle(request.getTitle());
            document.setDocType(request.getDocType());
            document.setVersion(document.getVersion() + 1);
            document.setDescription(request.getDescription());
            document.setFileName(request.getFileName());
            
            // 양산 격상 조건 체크 및 상태 갱신
            if (request.getTitle().contains("[양산확정]")) {
                document.setApprovalStatus(ApprovalStatus.APPROVED);
                document.setLifecycleStatus(LifecycleStatus.ACTIVE);
            } else {
                document.setLifecycleStatus(LifecycleStatus.DRAFT);
            }
            Document savedDoc = documentRepository.save(document);

            // 2. 도면 세부 정보 업데이트
            DrawingDetail drawingDetail = null;
            if (request.getPartName() != null && !request.getPartName().trim().isEmpty()) {
                drawingDetail = drawingDetailRepository.findByDocument_DocumentId(savedDoc.getDocumentId())
                        .orElse(DrawingDetail.builder().document(savedDoc).build());
                drawingDetail.setPartNumber(request.getPartNumber());
                drawingDetail.setPartName(request.getPartName());
                drawingDetail.setRevision(finalRevision);
                drawingDetail.setCadType(request.getCadType());
                drawingDetail.setScale(request.getScale());
                drawingDetail = drawingDetailRepository.save(drawingDetail);
            }

            // 3. BOM 목록 업데이트 (안전한 순차 삭제 후 재생성)
            List<DrawingBom> existingBoms = drawingBomRepository.findByDocument_DocumentId(savedDoc.getDocumentId());
            drawingBomRepository.deleteAll(existingBoms);

            if (request.getBomList() != null && !request.getBomList().isEmpty()) {
                List<DrawingBom> boms = request.getBomList().stream()
                        .map(dto -> DrawingBom.builder()
                                .document(savedDoc)
                                .externalItemId(dto.getExternalItemId())
                                .itemCode(dto.getItemCode())
                                .itemName(dto.getItemName())
                                .itemSource(dto.getItemSource() != null ? dto.getItemSource() : "ERP")
                                .quantity(dto.getQuantity())
                                .unit(dto.getUnit())
                                .childDocument(dto.getChildDocumentId() != null 
                                        ? documentRepository.findById(dto.getChildDocumentId()).orElse(null) 
                                        : null)
                                .build())
                        .collect(Collectors.toList());
                drawingBomRepository.saveAll(boms);
            }

            // 4. 감사 로그 기록
            String auditReason = request.getChangeReason();
            if (auditReason == null || auditReason.trim().isEmpty()) {
                auditReason = request.getTitle().contains("[양산확정]") ? "양산 확정 및 품번 등록 반영" : "도면 정보 수정";
            }
            DocumentAuditLog auditLog = DocumentAuditLog.builder()
                    .documentId(savedDoc.getDocumentId())
                    .actionType("UPDATE")
                    .actorId(savedDoc.getAuthorId())
                    .reason("[" + finalRevision + "] " + auditReason)
                    .build();
            auditLogRepository.save(auditLog);

            String mockPresignedUrl = "https://dms-s3-bucket.s3.amazonaws.com/staged/" + savedDoc.getDocNumber() + "?presigned=true";
            return convertToResponse(savedDoc, drawingDetail, mockPresignedUrl);
        }

        // 1. 도면 대표 엔티티 생성 (신규)
        LifecycleStatus initialLifecycle = request.getTitle().contains("[양산확정]") 
                ? LifecycleStatus.ACTIVE 
                : LifecycleStatus.DRAFT;

        ApprovalStatus initialApproval = (request.getDocType() == DocType.EXTERNAL) 
                ? ApprovalStatus.APPROVED 
                : ApprovalStatus.DRAFT;

        // [동시성 자동 채번 가드레일]: 일반 문서 신규 등록 시 등록 직전에 가장 최신 번호를 획득하여 문서 번호 최종 Overwrite
        String finalDocNumber = request.getDocNumber();
        boolean isGeneralDoc = (request.getPartName() == null || request.getPartName().trim().isEmpty()) &&
                               (request.getPartNumber() == null || request.getPartNumber().trim().isEmpty());
        if (isGeneralDoc && request.getFormType() != null && !request.getFormType().trim().isEmpty()) {
            finalDocNumber = generateNextDocNumber(request.getFormType());
            log.info("[최종 채번 확정] 일반 문서 신규 기안 등록 시점 채번 Override: {} ➔ {}", request.getDocNumber(), finalDocNumber);
        }

        Document document = Document.builder()
                .docNumber(finalDocNumber)
                .title(request.getTitle())
                .docType(request.getDocType())
                .approvalStatus(initialApproval)
                .lifecycleStatus(initialLifecycle)
                .fileStatus(FileStatus.STAGED)
                .authorId(request.getAuthorId() != null ? request.getAuthorId() : 1L)
                .version(1)
                .description(request.getDescription())
                .fileName(request.getFileName())
                .build();

        Document savedDoc = documentRepository.save(document);

        // 2. 도면 세부 정보 생성 (신규)
        DrawingDetail drawingDetail = null;
        if (request.getPartName() != null && !request.getPartName().trim().isEmpty()) {
            drawingDetail = DrawingDetail.builder()
                    .document(savedDoc)
                    .partNumber(request.getPartNumber())
                    .partName(request.getPartName())
                    .revision(finalRevision)
                    .cadType(request.getCadType())
                    .scale(request.getScale())
                    .build();
            drawingDetailRepository.save(drawingDetail);
        }

        // 3. 외부 BOM 목록 저장 (신규)
        if (request.getBomList() != null && !request.getBomList().isEmpty()) {
            List<DrawingBom> boms = request.getBomList().stream()
                    .map(dto -> DrawingBom.builder()
                            .document(savedDoc)
                            .externalItemId(dto.getExternalItemId())
                            .itemCode(dto.getItemCode())
                            .itemName(dto.getItemName())
                            .itemSource(dto.getItemSource() != null ? dto.getItemSource() : "ERP")
                            .quantity(dto.getQuantity())
                            .unit(dto.getUnit())
                            .childDocument(dto.getChildDocumentId() != null 
                                    ? documentRepository.findById(dto.getChildDocumentId()).orElse(null) 
                                    : null)
                            .build())
                    .collect(Collectors.toList());
            drawingBomRepository.saveAll(boms);
        }

        // 4. 감사 로그 기록 (신규)
        String initAuditReason = request.getChangeReason();
        if (initAuditReason == null || initAuditReason.trim().isEmpty()) {
            initAuditReason = "신규 도면 등록 (" + request.getDocType() + ")";
        }
        DocumentAuditLog auditLog = DocumentAuditLog.builder()
                .documentId(savedDoc.getDocumentId())
                .actionType("CREATE")
                .actorId(savedDoc.getAuthorId())
                .reason("[" + finalRevision + "] " + initAuditReason)
                .build();
        auditLogRepository.save(auditLog);

        String mockPresignedUrl = "https://dms-s3-bucket.s3.amazonaws.com/staged/" + savedDoc.getDocNumber() + "?presigned=true";
        return convertToResponse(savedDoc, drawingDetail, mockPresignedUrl);
    }

    public DocumentResponse getDocument(Long documentId) {
        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND, "존재하지 않는 도면입니다: " + documentId));
        DrawingDetail detail = drawingDetailRepository.findByDocument_DocumentId(documentId).orElse(null);
        return convertToResponse(document, detail, null);
    }

    private DocumentResponse convertToResponse(Document doc, DrawingDetail detail, String presignedUrl) {
        List<DrawingBom> boms = drawingBomRepository.findByDocument_DocumentId(doc.getDocumentId());
        List<DrawingBomDto> bomDtos = boms.stream()
                .map(b -> DrawingBomDto.builder()
                        .externalItemId(b.getExternalItemId())
                        .itemCode(b.getItemCode())
                        .itemName(b.getItemName())
                        .itemSource(b.getItemSource())
                        .quantity(b.getQuantity())
                        .unit(b.getUnit())
                        .childDocumentId(b.getChildDocument() != null ? b.getChildDocument().getDocumentId() : null)
                        .childDocNumber(b.getChildDocument() != null ? b.getChildDocument().getDocNumber() : null)
                        .childTitle(b.getChildDocument() != null ? b.getChildDocument().getTitle() : null)
                        .build())
                .collect(Collectors.toList());

        String displayDocNum = doc.getDocNumber();
        if (displayDocNum != null && displayDocNum.contains("_DELETED_")) {
            displayDocNum = displayDocNum.substring(0, displayDocNum.indexOf("_DELETED_"));
        }

        return DocumentResponse.builder()
                .documentId(doc.getDocumentId())
                .docNumber(displayDocNum)
                .title(doc.getTitle())
                .docType(doc.getDocType())
                .approvalStatus(doc.getApprovalStatus())
                .lifecycleStatus(doc.getLifecycleStatus())
                .fileStatus(doc.getFileStatus())
                .version(doc.getVersion())
                .partNumber(detail != null ? detail.getPartNumber() : null)
                .partName(detail != null ? detail.getPartName() : null)
                .revision(detail != null ? detail.getRevision() : null)
                .cadType(detail != null ? detail.getCadType() : null)
                .scale(detail != null ? detail.getScale() : null)
                .presignedUploadUrl(presignedUrl)
                .bomList(bomDtos)
                .createdAt(doc.getCreatedAt())
                .updatedAt(doc.getUpdatedAt())
                .isDeleted(doc.getIsDeleted())
                .fileName(doc.getFileName())
                .authorId(doc.getAuthorId())
                .description(doc.getDescription())
                .build();
    }

    /**
     * 전체 도면 목록 조회
     */
    public List<DocumentResponse> getAllDocuments() {
        List<Document> documents = documentRepository.findAll();
        return documents.stream()
                .map(doc -> {
                    DrawingDetail detail = drawingDetailRepository.findByDocument_DocumentId(doc.getDocumentId()).orElse(null);
                    return convertToResponse(doc, detail, null);
                })
                .collect(Collectors.toList());
    }

    /**
     * 도면 문서 및 연관 BOM/Detail 정보 안전 삭제 (폐기)
     */
    @Transactional
    public void deleteDocument(Long documentId) {
        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND));

        if (Boolean.TRUE.equals(document.getIsDeleted())) {
            // 이미 소프트 삭제된 경우 -> 물리 삭제
            List<DrawingBom> boms = drawingBomRepository.findByDocument_DocumentId(documentId);
            drawingBomRepository.deleteAll(boms);

            drawingDetailRepository.findByDocument_DocumentId(documentId)
                    .ifPresent(drawingDetailRepository::delete);

            documentRepository.delete(document);
            log.info("[도면 영구 삭제] 문서 ID #{} 물리 폐기 완료", documentId);
        } else {
            // 소프트 삭제 처리 (고유 제약조건 회피를 위해 docNumber에 접미사 부여)
            document.setIsDeleted(true);
            document.setLifecycleStatus(LifecycleStatus.DELETED);
            
            String originDocNum = document.getDocNumber();
            String uniqueDeletedDocNum = originDocNum + "_DELETED_" + System.currentTimeMillis();
            document.setDocNumber(uniqueDeletedDocNum);
            
            documentRepository.save(document);
            log.info("[도면 소프트 삭제] 문서 ID #{} 휴지통 이동 완료 (도면 번호 변경: {} -> {})", 
                    documentId, originDocNum, uniqueDeletedDocNum);
        }
    }

    /**
     * 도면 복원
     */
    @Transactional
    public void restoreDocument(Long documentId) {
        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND));

        if (!Boolean.TRUE.equals(document.getIsDeleted())) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE, "삭제되지 않은 도면입니다.");
        }

        // 1. 접미사가 붙어 있는 경우 원래 도면 번호로 원복 시도
        String currentDocNumber = document.getDocNumber();
        String originalDocNumber = currentDocNumber;
        if (currentDocNumber.contains("_DELETED_")) {
            originalDocNumber = currentDocNumber.substring(0, currentDocNumber.indexOf("_DELETED_"));
        }

        // 2. 원래 도면 번호로 이미 대장에 활성화(정상 등록)된 도면이 있는지 중복 체크!
        Optional<Document> activeDupDoc = documentRepository.findByDocNumber(originalDocNumber);
        if (activeDupDoc.isPresent() && !Boolean.TRUE.equals(activeDupDoc.get().getIsDeleted())) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE, 
                    "동일한 도면 번호(" + originalDocNumber + ")가 이미 대장에 등록되어 있습니다. 복구할 수 없습니다.");
        }

        document.setDocNumber(originalDocNumber);
        document.setIsDeleted(false);
        LifecycleStatus restoreLifecycle = (document.getDocType() == DocType.EXTERNAL)
                ? LifecycleStatus.ACTIVE
                : LifecycleStatus.DRAFT;
        document.setLifecycleStatus(restoreLifecycle);
        documentRepository.save(document);
        log.info("[도면 복원] 문서 ID #{} 정상 원복 완료 (도면 번호 원복: {})", documentId, originalDocNumber);
    }

    /**
     * 특정 도면의 변경 감사 이력 조회
     */
    public List<DocumentAuditLog> getDocumentLogs(Long documentId) {
        return auditLogRepository.findByDocumentIdOrderByCreatedAtDesc(documentId);
    }

    /**
     * 파일 업로드 성공 시 Document 테이블에 실제 파일명을 영속 보관
     */
    @Transactional
    public void updateFileName(Long documentId, String fileName) {
        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND, "존재하지 않는 도면입니다: " + documentId));
        document.setFileName(fileName);
        documentRepository.save(document);
    }

    /**
     * 파일 업로드 성공 시 Document 테이블에 실제 파일명을 영속 보관하고
     * 고유 UUID와 원본 파일명을 감사 로그에 매핑 적재
     */
    @Transactional
    public void updateFileDetails(Long documentId, String originalFileName, String storedFileUuid, int version, Long actorId, String changeReason) {
        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND, "존재하지 않는 문서입니다: " + documentId));
        document.setFileName(originalFileName);
        documentRepository.save(document);
        
        // 감사 로그에 업로드 내역 영구 기록
        DocumentAuditLog auditLog = DocumentAuditLog.builder()
                .documentId(documentId)
                .actionType("UPLOAD")
                .actorId(actorId != null ? actorId : document.getAuthorId())
                .originalFileName(originalFileName)
                .storedFileUuid(storedFileUuid)
                .reason("[" + version + "차 개정 파일 업로드] " + (changeReason != null ? changeReason : "물리 파일 갱신 및 UUID 매핑 완료"))
                .build();
        auditLogRepository.save(auditLog);
    }

    /**
     * 특정 도면의 버전 조건(또는 Floor Version)에 따라 감사 로그를 10ms 이내 단일 쿼리 룩업
     */
    @Transactional(readOnly = true)
    public DocumentAuditLog findLatestAuditLogForFile(Long documentId, Integer version) {
        List<DocumentAuditLog> logs = auditLogRepository.findByDocumentIdOrderByCreatedAtDesc(documentId);
        if (logs == null || logs.isEmpty()) {
            return null;
        }

        // 1. 특정 버전이 요청된 경우, 해당 버전에 매핑된 UPLOAD 로그 검색
        if (version != null) {
            for (DocumentAuditLog logItem : logs) {
                if ("UPLOAD".equals(logItem.getActionType()) && logItem.getReason() != null 
                        && logItem.getReason().contains("[" + version + "차")) {
                    if (logItem.getStoredFileUuid() != null) {
                        return logItem;
                    }
                }
            }
            
            // 2. 만약 버전 UPLOAD 매핑이 없다면 ➔ Floor Version 매칭 (요청 버전 이하의 UPLOAD 로그 중 가장 최신의 것 탐색)
            for (DocumentAuditLog logItem : logs) {
                if ("UPLOAD".equals(logItem.getActionType()) && logItem.getReason() != null) {
                    try {
                        String reasonStr = logItem.getReason();
                        int openBrace = reasonStr.indexOf("[");
                        int closeBrace = reasonStr.indexOf("차");
                        if (openBrace != -1 && closeBrace != -1) {
                            int fileVer = Integer.parseInt(reasonStr.substring(openBrace + 1, closeBrace));
                            if (fileVer <= version && logItem.getStoredFileUuid() != null) {
                                return logItem;
                            }
                        }
                    } catch (NumberFormatException e) {
                        // ignore
                    }
                }
            }
        }

        // 3. 디폴트: 가장 최근에 등록된 UPLOAD 로그의 파일 매핑 반환
        for (DocumentAuditLog logItem : logs) {
            if ("UPLOAD".equals(logItem.getActionType()) && logItem.getStoredFileUuid() != null) {
                return logItem;
            }
        }

        return null;
    }

    /**
     * 양식 구분에 맞춰 순차 자동 채번 문서 번호 생성 (PREFIX-오늘날짜-3자리순차일련번호)
     */
    public String generateNextDocNumber(String formType) {
        String prefixCode = "GEN";
        if (formType != null) {
            switch (formType.toUpperCase()) {
                case "GENERAL":
                    prefixCode = "GEN";
                    break;
                case "PURCHASE":
                    prefixCode = "PUR";
                    break;
                case "LEAVE":
                    prefixCode = "VAC";
                    break;
                case "EXPENSE":
                    prefixCode = "EXP";
                    break;
                case "EXTERNAL":
                    prefixCode = "EXT";
                    break;
                case "ETC":
                    prefixCode = "ETC";
                    break;
            }
        }

        String todayStr = java.time.format.DateTimeFormatter.ofPattern("yyyyMMdd")
                .format(java.time.LocalDateTime.now());
        String searchPrefix = prefixCode + "-" + todayStr + "-";
        
        List<Document> documents = documentRepository.findByDocNumberStartingWithOrderByDocNumberDesc(searchPrefix);
        int nextSequence = 1;
        
        if (documents != null && !documents.isEmpty()) {
            for (Document doc : documents) {
                String docNum = doc.getDocNumber();
                if (docNum.contains("_DELETED_")) {
                    docNum = docNum.substring(0, docNum.indexOf("_DELETED_"));
                }
                
                if (docNum.startsWith(searchPrefix) && docNum.length() >= searchPrefix.length() + 3) {
                    try {
                        String seqStr = docNum.substring(searchPrefix.length(), searchPrefix.length() + 3);
                        int seq = Integer.parseInt(seqStr);
                        nextSequence = seq + 1;
                        break;
                    } catch (NumberFormatException e) {
                        // ignore
                    }
                }
            }
        }
        
        return String.format("%s%03d", searchPrefix, nextSequence);
    }
}

