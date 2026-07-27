package com.dms.backend.domain.approval.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ApprovalRecallRequest {
    private String actorId;
    private String reason;
}
