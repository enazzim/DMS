package com.dms.backend.domain.approval.dto;

import lombok.*;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ApprovalDelegateRequest {
    private String delegateUserId;
    private LocalDateTime delegateStartDate;
    private LocalDateTime delegateEndDate;
}
