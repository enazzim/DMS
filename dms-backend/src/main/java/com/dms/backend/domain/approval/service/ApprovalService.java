package com.dms.backend.domain.approval.service;

import com.dms.backend.domain.approval.dto.*;
import com.dms.backend.domain.approval.entity.Approval;
import com.dms.backend.domain.approval.entity.ApprovalLine;
import com.dms.backend.domain.approval.entity.ApprovalAuditLog;
import com.dms.backend.domain.approval.repository.ApprovalRepository;
import com.dms.backend.domain.approval.repository.ApprovalLineRepository;
import com.dms.backend.domain.approval.repository.ApprovalAuditLogRepository;
import com.dms.backend.domain.document.entity.Document;
import com.dms.backend.domain.document.enums.ApprovalStatus;
import com.dms.backend.domain.document.enums.LifecycleStatus;
import com.dms.backend.domain.document.repository.DocumentRepository;
import com.dms.backend.global.exception.CustomException;
import com.dms.backend.global.exception.ErrorCode;
import com.dms.backend.global.sse.SseEmitterRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ApprovalService {

    private final DocumentRepository documentRepository;
    private final ApprovalRepository approvalRepository;
    private final ApprovalLineRepository approvalLineRepository;
    private final ApprovalAuditLogRepository auditLogRepository;
    private final SseEmitterRepository sseEmitterRepository;

    @Transactional
    public List<ApprovalLineResponse> submitApproval(ApprovalSubmitRequest request) {
        log.info("[전자결재 상신] Document ID: {}, Submitter: {}", request.getDocumentId(), request.getSubmitterId());

        Document document = documentRepository.findById(request.getDocumentId())
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND, "존재하지 않는 도면/문서입니다: " + request.getDocumentId()));

        if (document.getApprovalStatus() == ApprovalStatus.UNDER_REVIEW) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE, "이미 결재 심사가 진행 중인 문서입니다.");
        }

        // 1. 기존 결재 정보 재사용 또는 클린업 처리 (재기안 대비 - 기존 마스터 재사용하여 캐시 정합성 유지)
        Optional<Approval> existingOpt = approvalRepository.findByDocumentId(request.getDocumentId());
        Approval approval;
        if (existingOpt.isPresent()) {
            approval = existingOpt.get();
            // 기존 자식 라인 영구 소거
            List<ApprovalLine> oldLines = approvalLineRepository.findByApprovalIdOrderByStepNoAsc(approval.getId());
            approvalLineRepository.deleteAllInBatch(oldLines);
            
            // 마스터 상태 리셋
            approval.setCurrentStep(1);
            approval.setStatus(ApprovalStatus.UNDER_REVIEW.name());
            approval = approvalRepository.save(approval);
        } else {
            // 결재 마스터 신규 생성 및 저장
            approval = Approval.builder()
                    .documentId(request.getDocumentId())
                    .currentStep(1)
                    .status(ApprovalStatus.UNDER_REVIEW.name())
                    .build();
            approval = approvalRepository.save(approval);
        }
        Approval savedApproval = approval;

        // 3. 다단계 결재선 목록 구축
        List<ApprovalLine> lines = new ArrayList<>();
        for (ApprovalSubmitRequest.ApproverStepDto step : request.getApproverSteps()) {
            // 1차 결재선 노드는 PENDING, 그 외는 WAITING 으로 초기화
            String initialStatus = (step.getStepSequence() == 1) ? "PENDING" : "WAITING";

            ApprovalLine line = ApprovalLine.builder()
                    .approval(savedApproval)
                    .stepNo(step.getStepSequence())
                    .approverId(step.getApproverId().toString())
                    .status(initialStatus)
                    .receiverType("APPROVER") // 기본 지정
                    .parallelPolicy("ALL") // 기본 AND 결재 정책
                    .build();
            lines.add(line);
        }
        List<ApprovalLine> savedLines = approvalLineRepository.saveAll(lines);

        // 4. 부모 문서 결재 상태 갱신 (DRAFT -> UNDER_REVIEW)
        document.setApprovalStatus(ApprovalStatus.UNDER_REVIEW);

        // 5. 감사 원장 로그 기록 (SUBMIT)
        ApprovalAuditLog auditLog = ApprovalAuditLog.builder()
                .documentId(request.getDocumentId())
                .stepNo(0)
                .actorId(request.getSubmitterId() != null ? request.getSubmitterId().toString() : "SYSTEM")
                .actionType("SUBMIT")
                .comment("결재 기안 상신 완료 (" + savedLines.size() + "단계)")
                .build();
        auditLogRepository.save(auditLog);

        // 6. 실시간 알림 발송
        sseEmitterRepository.sendToAll("DOCUMENT_SUBMITTED", "도면/문서 [" + document.getDocNumber() + "] 가 상신되었습니다.");

        return convertToResponseList(savedLines);
    }

    @Transactional
    public ApprovalLineResponse processApproval(Long approvalLineId, ApprovalActionRequest request) {
        log.info("[결재 심사 처리] Line ID: {}, Action User: {}, Approved: {}", approvalLineId, request.getApproverId(), request.getIsApproved());

        ApprovalLine line = approvalLineRepository.findById(approvalLineId)
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND, "존재하지 않는 결재선 노드입니다: " + approvalLineId));

        Approval approval = line.getApproval();
        Document document = documentRepository.findById(approval.getDocumentId())
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND, "연동된 도면/문서를 찾을 수 없습니다: " + approval.getDocumentId()));

        // 1. 현재 결재 차수 검증
        if (!line.getStepNo().equals(approval.getCurrentStep())) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE, "현재 승인 차례가 아닙니다.");
        }

        // 2. 이미 처리된 노드인지 검증
        if (!"PENDING".equals(line.getStatus())) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE, "이미 처리되었거나 활성화된 결재 대기 상태가 아닙니다.");
        }

        // 3. 대결(Proxy) 유효 기간 및 5분 Grace Period 가드레일 검증
        String actionType = "APPROVE";
        if (!line.getApproverId().equals(request.getApproverId().toString())) {
            // 대결자로 위임 지정되었는지 확인
            if (line.getDelegateUserId() != null && line.getDelegateUserId().equals(request.getApproverId().toString())) {
                LocalDateTime now = LocalDateTime.now();
                // 💡 5분 유예 시간(Grace Period) 정책 반영
                LocalDateTime softLimit = (line.getDelegateEndDate() != null) ? line.getDelegateEndDate().plusMinutes(5) : null;

                if (line.getDelegateStartDate() != null && now.isBefore(line.getDelegateStartDate())) {
                    throw new CustomException(ErrorCode.FORBIDDEN, "대결 위임 시작 일시 이전입니다.");
                }
                if (softLimit != null && now.isAfter(softLimit)) {
                    throw new CustomException(ErrorCode.FORBIDDEN, "대결 위임 기간(유예시간 5분 포함)이 완전히 만료되었습니다. 원 결재자 계정으로 서명을 진행하십시오.");
                }
                actionType = "PROXY_APPROVE"; // 대결 서명 마스킹
            } else {
                throw new CustomException(ErrorCode.FORBIDDEN, "결재 권한이 없습니다.");
            }
        }

        // 💡 심사 의견 기록 (의견 불변 제약 적용 - 한 번 저장된 의견은 수정 불가)
        line.setComment(request.getComment());

        if (request.getIsApproved()) {
            // [승인 시나리오]
            line.setStatus("APPROVED");
            line.setApprovedAt(LocalDateTime.now());

            // 💡 병렬 결재 ANY 정책 지원
            if (line.getParallelGroup() != null && "ANY".equals(line.getParallelPolicy())) {
                List<ApprovalLine> sibs = approvalLineRepository.findByApprovalIdOrderByStepNoAsc(approval.getId()).stream()
                        .filter(l -> l.getStepNo().equals(line.getStepNo()) && !l.getId().equals(line.getId()))
                        .toList();

                for (ApprovalLine sib : sibs) {
                    if ("PENDING".equals(sib.getStatus()) || "WAITING".equals(sib.getStatus())) {
                        sib.setStatus("SKIPPED");
                        sib.setComment("동료 승인자 [" + request.getApproverId() + "]의 선행 승인 합의로 자동 스킵");
                        sib.setApprovedAt(LocalDateTime.now());
                        approvalLineRepository.save(sib);

                        // 💡 AUTO_SKIP 감사 로그 원장 적재 명세화
                        ApprovalAuditLog skipLog = ApprovalAuditLog.builder()
                                .documentId(document.getDocumentId())
                                .stepNo(sib.getStepNo())
                                .actorId("SYSTEM")
                                .actionType("AUTO_SKIP")
                                .comment("동료 결재자 [" + request.getApproverId() + "]의 선행 승인으로 인한 자동 Skip(건너뜀) 처리됨")
                                .build();
                        auditLogRepository.save(skipLog);
                    }
                }
            }

            // 동일 차수(stepNo)의 모든 결재가 완료되었는지 확인 (AND 조건 검증)
            List<ApprovalLine> currentStepLines = approvalLineRepository.findByApprovalIdOrderByStepNoAsc(approval.getId()).stream()
                    .filter(l -> l.getStepNo().equals(line.getStepNo()))
                    .toList();
            boolean isStepFinished = currentStepLines.stream().allMatch(l -> "APPROVED".equals(l.getStatus()) || "SKIPPED".equals(l.getStatus()));

            if (isStepFinished) {
                // 다음 차수가 존재하는지 검색
                List<ApprovalLine> allLines = approvalLineRepository.findByApprovalIdOrderByStepNoAsc(approval.getId());
                List<ApprovalLine> nextStepLines = allLines.stream()
                        .filter(l -> l.getStepNo() > approval.getCurrentStep())
                        .toList();

                if (!nextStepLines.isEmpty()) {
                    // [다음 차수로 전이]
                    int nextStep = nextStepLines.get(0).getStepNo();
                    approval.setCurrentStep(nextStep);

                    // 다음 차수 결재선 노드들을 PENDING 으로 활성화
                    for (ApprovalLine l : allLines) {
                        if (l.getStepNo() == nextStep) {
                            l.setStatus("PENDING");
                        }
                    }
                    sseEmitterRepository.sendToAll("STEP_TRANSITION", "도면/문서 [" + document.getDocNumber() + "] 가 다음 결재 차수로 넘어갔습니다.");
                } else {
                    // [최종 결재 완료 격상]
                    approval.setStatus(ApprovalStatus.APPROVED.name());
                    document.setApprovalStatus(ApprovalStatus.APPROVED);
                    document.setLifecycleStatus(LifecycleStatus.ACTIVE);

                    // 💡 동일 품번의 기존 ACTIVE 도면을 찾아 SUPERSEDED 로 만료 자동전환
                    documentRepository.findAll().stream()
                            .filter(d -> d.getDocNumber().equals(document.getDocNumber()) && 
                                         !d.getDocumentId().equals(document.getDocumentId()) && 
                                         d.getLifecycleStatus() == LifecycleStatus.ACTIVE)
                            .forEach(oldDoc -> {
                                oldDoc.setLifecycleStatus(LifecycleStatus.SUPERSEDED);
                                documentRepository.save(oldDoc);
                            });

                    // 실시간 단말기 원격 뷰어 강제 제어 리로드
                    sseEmitterRepository.sendToAll("FORCE_RELOAD", "도면 [" + document.getDocNumber() + "] 최종 배포 승인으로 공정 단말 화면이 리로드됩니다.");
                }
            }
        } else {
            // [반려 시나리오]
            if (request.getComment() == null || request.getComment().trim().isEmpty()) {
                throw new CustomException(ErrorCode.INVALID_INPUT_VALUE, "반려 의견(사유)은 공란으로 둘 수 없습니다.");
            }

            line.setStatus("REJECTED");
            line.setApprovedAt(LocalDateTime.now());

            approval.setStatus(ApprovalStatus.REJECTED.name());
            document.setApprovalStatus(ApprovalStatus.REJECTED);

            // 반려 시 동일 결재선 내의 대기 인원도 CANCELLED 처리
            List<ApprovalLine> allLines = approvalLineRepository.findByApprovalIdOrderByStepNoAsc(approval.getId());
            for (ApprovalLine l : allLines) {
                if ("PENDING".equals(l.getStatus()) || "WAITING".equals(l.getStatus())) {
                    l.setStatus("CANCELLED");
                }
            }

            actionType = "REJECT";
            sseEmitterRepository.sendToAll("DOCUMENT_REJECTED", "도면/문서 [" + document.getDocNumber() + "] 반려 처리됨: " + request.getComment());
        }

        // 4. 감사 로그 원장 적재
        ApprovalAuditLog audit = ApprovalAuditLog.builder()
                .documentId(document.getDocumentId())
                .stepNo(line.getStepNo())
                .actorId(request.getApproverId().toString())
                .actionType(actionType)
                .comment(request.getComment())
                .build();
        auditLogRepository.save(audit);

        return convertToResponse(line);
    }

    @Transactional
    public void recallApproval(Long documentId, String actorId, String reason) {
        log.info("[기안 회수 실행] Document ID: {}, Actor: {}, Reason: {}", documentId, actorId, reason);

        Approval approval = approvalRepository.findByDocumentId(documentId)
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND, "해당 문서의 결재 기안서가 존재하지 않습니다: " + documentId));

        if (!ApprovalStatus.UNDER_REVIEW.name().equals(approval.getStatus())) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE, "기안 심사중(UNDER_REVIEW) 상태인 문서만 회수할 수 있습니다.");
        }

        // 💡 조건부 회수 가드레일 검증 (이미 승인/반려 의사결정을 완료한 노드가 존재 시 회수 불가)
        List<ApprovalLine> lines = approvalLineRepository.findByApprovalIdOrderByStepNoAsc(approval.getId());
        boolean hasProcessed = lines.stream()
                .anyMatch(l -> "APPROVED".equals(l.getStatus()) || "REJECTED".equals(l.getStatus()));

        if (hasProcessed) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE, "이미 1차 결재선의 의사결정이 진행되었으므로 기안을 회수할 수 없습니다.");
        }

        Document document = documentRepository.findById(documentId)
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND, "연동된 도면/문서를 찾을 수 없습니다: " + documentId));

        // 1. 결재 마스터 및 부모 문서 DRAFT 원복
        approval.setStatus(ApprovalStatus.DRAFT.name());
        approval.setCurrentStep(1);
        document.setApprovalStatus(ApprovalStatus.DRAFT);

        // 2. 결재선 WAITING 초기화 및 입력 흔적 소거
        for (ApprovalLine l : lines) {
            l.setStatus("WAITING");
            l.setApprovedAt(null);
            l.setComment(null);
        }

        // 3. 💡 RECALL 감사 로그 원장 아카이빙 적재 명세화
        ApprovalAuditLog audit = ApprovalAuditLog.builder()
                .documentId(documentId)
                .stepNo(0)
                .actorId(actorId)
                .actionType("RECALL")
                .comment(reason != null ? reason : "기안자에 의한 결재 기안 수동 회수")
                .build();
        auditLogRepository.save(audit);

        sseEmitterRepository.sendToAll("DOCUMENT_RECALLED", "도면/문서 [" + document.getDocNumber() + "] 가 기안자에 의해 회수되었습니다.");
    }

    public List<ApprovalLineResponse> getApprovalLines(Long documentId) {
        Approval approval = approvalRepository.findByDocumentId(documentId)
                .orElse(null);
        if (approval == null) {
            // 💡 [과거 등록 도면 / 즉시 승인 도면 예외 처리]
            // 데이터베이스 상에 결재선(Approval)이 존재하지 않는 문서의 경우, 기안자(Author) 정보를 토대로 1단계 즉시 승인 완료선을 동적 생성하여 서빙함.
            return documentRepository.findById(documentId)
                    .map(doc -> {
                        List<ApprovalLineResponse> fallbackList = new ArrayList<>();
                        String statusStr = doc.getApprovalStatus() != null ? doc.getApprovalStatus().name() : "APPROVED";
                        fallbackList.add(ApprovalLineResponse.builder()
                                .approvalLineId(-1L)
                                .documentId(documentId)
                                .approverId(doc.getAuthorId() != null ? doc.getAuthorId() : 1L)
                                .stepSequence(1)
                                .stepStatus(statusStr)
                                .comment(doc.getDocType() == com.dms.backend.domain.document.enums.DocType.EXTERNAL 
                                        ? "거래처 수신 도면 / 결재선 패스 자동 승인" 
                                        : "시스템 즉시 승인 완료 (결재선 미지정)")
                                .approvedAt(doc.getCreatedAt())
                                .build());
                        return fallbackList;
                    }).orElseGet(ArrayList::new);
        }
        List<ApprovalLine> lines = approvalLineRepository.findByApprovalIdOrderByStepNoAsc(approval.getId());
        return convertToResponseList(lines);
    }

    private ApprovalLineResponse convertToResponse(ApprovalLine line) {
        return ApprovalLineResponse.builder()
                .approvalLineId(line.getId())
                .documentId(line.getApproval().getDocumentId())
                .approverId(Long.parseLong(line.getApproverId()))
                .stepSequence(line.getStepNo())
                .stepStatus(line.getStatus())
                .comment(line.getComment())
                .approvedAt(line.getApprovedAt())
                .build();
    }

    private List<ApprovalLineResponse> convertToResponseList(List<ApprovalLine> lines) {
        return lines.stream().map(this::convertToResponse).collect(Collectors.toList());
    }

    @Transactional
    public ApprovalLineResponse delegateApprovalLine(Long approvalLineId, ApprovalDelegateRequest request) {
        log.info("[대결 위임 지정] Line ID: {}, Delegate: {}", approvalLineId, request.getDelegateUserId());
        ApprovalLine line = approvalLineRepository.findById(approvalLineId)
                .orElseThrow(() -> new CustomException(ErrorCode.DOCUMENT_NOT_FOUND, "존재하지 않는 결재선 노드입니다: " + approvalLineId));

        line.setDelegateUserId(request.getDelegateUserId());
        line.setDelegateStartDate(request.getDelegateStartDate());
        line.setDelegateEndDate(request.getDelegateEndDate());

        // 대결 감사 로그 원장 아카이빙 적재
        ApprovalAuditLog audit = ApprovalAuditLog.builder()
                .documentId(line.getApproval().getDocumentId())
                .stepNo(line.getStepNo())
                .actorId("SYSTEM")
                .actionType("DELEGATE")
                .comment("결재권자 [" + line.getApproverId() + "] 로부터 대결자 [" + request.getDelegateUserId() + "] 위임 지정됨 (기간: " + request.getDelegateStartDate() + " ~ " + request.getDelegateEndDate() + ")")
                .build();
        auditLogRepository.save(audit);

        return convertToResponse(line);
    }

    public List<ApprovalLineResponse> getMyPendingApprovals(String approverId) {
        log.info("[결재 대기함 조회] User ID: {}", approverId);
        List<ApprovalLine> allPending = approvalLineRepository.findAll().stream()
                .filter(l -> "PENDING".equals(l.getStatus()))
                .toList();

        LocalDateTime now = LocalDateTime.now();
        List<ApprovalLine> myPending = allPending.stream()
                .filter(l -> {
                    // 본인이 결재권자이거나
                    if (l.getApproverId().equals(approverId)) {
                        return true;
                    }
                    // 대결 수임 지정되었으며 유효 기간(5분 Grace Period 유예 포함) 내에 있는가
                    if (l.getDelegateUserId() != null && l.getDelegateUserId().equals(approverId)) {
                        LocalDateTime softLimit = (l.getDelegateEndDate() != null) ? l.getDelegateEndDate().plusMinutes(5) : null;
                        boolean startOk = (l.getDelegateStartDate() == null || !now.isBefore(l.getDelegateStartDate()));
                        boolean endOk = (softLimit == null || !now.isAfter(softLimit));
                        return startOk && endOk;
                    }
                    return false;
                })
                .collect(Collectors.toList());

        return convertToResponseList(myPending);
    }
}
