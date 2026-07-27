package com.dms.backend.domain.approval.dto;

import lombok.*;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ApprovalLineResponse {
    private Long approvalLineId;
    private Long documentId;
    private Long approverId;
    private Integer stepSequence;
    private String stepStatus;
    private String comment;
    private LocalDateTime approvedAt;
}
