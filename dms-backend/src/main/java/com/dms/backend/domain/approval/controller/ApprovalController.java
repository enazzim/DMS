package com.dms.backend.domain.approval.controller;

import com.dms.backend.domain.approval.dto.*;
import com.dms.backend.domain.approval.service.ApprovalService;
import com.dms.backend.global.common.ApiResponse;
import com.dms.backend.global.sse.SseEmitterRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/approvals")
@RequiredArgsConstructor
public class ApprovalController {

    private final ApprovalService approvalService;
    private final SseEmitterRepository sseEmitterRepository;

    // 1. 결재 상신 API
    @PostMapping("/submit")
    public ApiResponse<List<ApprovalLineResponse>> submitApproval(@RequestBody ApprovalSubmitRequest request) {
        log.info("[API REST] 결재 기안 상신 요청 - Document ID: {}", request.getDocumentId());
        List<ApprovalLineResponse> responses = approvalService.submitApproval(request);
        return ApiResponse.success(responses);
    }

    // 2. 결재 심사 처리 API (승인/반려)
    @PostMapping("/{approvalLineId}/action")
    public ApiResponse<ApprovalLineResponse> processApproval(
            @PathVariable("approvalLineId") Long approvalLineId,
            @RequestBody ApprovalActionRequest request) {
        log.info("[API REST] 결재 심사 처리 요청 - Line ID: {}, Action User: {}", approvalLineId, request.getApproverId());
        ApprovalLineResponse response = approvalService.processApproval(approvalLineId, request);
        return ApiResponse.success(response);
    }

    // 3. 기안 회수 API
    @PostMapping("/documents/{documentId}/recall")
    public ApiResponse<Void> recallApproval(
            @PathVariable("documentId") Long documentId,
            @RequestBody ApprovalRecallRequest request) {
        log.info("[API REST] 기안 회수 요청 - Document ID: {}, Actor: {}", documentId, request.getActorId());
        approvalService.recallApproval(documentId, request.getActorId(), request.getReason());
        return ApiResponse.success(null);
    }

    // 4. 특정 문서의 결재선 조회 API
    @GetMapping("/documents/{documentId}/lines")
    public ApiResponse<List<ApprovalLineResponse>> getApprovalLines(@PathVariable("documentId") Long documentId) {
        log.info("[API REST] 결재선 조회 요청 - Document ID: {}", documentId);
        List<ApprovalLineResponse> responses = approvalService.getApprovalLines(documentId);
        return ApiResponse.success(responses);
    }

    // 5. 대결 위임 지정 API
    @PostMapping("/{approvalLineId}/delegate")
    public ApiResponse<ApprovalLineResponse> delegateApprovalLine(
            @PathVariable("approvalLineId") Long approvalLineId,
            @RequestBody ApprovalDelegateRequest request) {
        log.info("[API REST] 대결 지정 요청 - Line ID: {}, Delegate: {}", approvalLineId, request.getDelegateUserId());
        ApprovalLineResponse response = approvalService.delegateApprovalLine(approvalLineId, request);
        return ApiResponse.success(response);
    }

    // 6. 내가 처리할 결재 대기 목록 조회 API
    @GetMapping("/my-pending")
    public ApiResponse<List<ApprovalLineResponse>> getMyPendingApprovals(@RequestParam("approverId") String approverId) {
        log.info("[API REST] 결재 대기 목록 조회 요청 - User ID: {}", approverId);
        List<ApprovalLineResponse> responses = approvalService.getMyPendingApprovals(approverId);
        return ApiResponse.success(responses);
    }

    // 현장 단말기 및 웹 화면 SSE 실시간 원격 제어 구독 API
    @GetMapping(value = "/sse/subscribe", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter subscribeSse() {
        String emitterId = UUID.randomUUID().toString();
        SseEmitter sseEmitter = new SseEmitter(60 * 1000L * 60); // 1시간
        sseEmitterRepository.save(emitterId, sseEmitter);

        sseEmitter.onCompletion(() -> sseEmitterRepository.deleteById(emitterId));
        sseEmitter.onTimeout(() -> sseEmitterRepository.deleteById(emitterId));

        // 최초 연결 시 더미 이벤트 전송
        try {
            sseEmitter.send(SseEmitter.event().name("CONNECT").data("SSE Connection established: " + emitterId));
        } catch (Exception e) {
            log.error("Failed to send initial SSE connect event", e);
        }

        return sseEmitter;
    }
}
