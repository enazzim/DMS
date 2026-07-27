package com.dms.backend.domain.approval.entity;

import lombok.*;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "approval_audit_logs")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class ApprovalAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "log_id")
    private Long logId;

    @Column(name = "document_id", nullable = false)
    private Long documentId;

    @Column(name = "step_no", nullable = false)
    private Integer stepNo;

    @Column(name = "actor_id", nullable = false, length = 50)
    private String actorId;

    @Column(name = "action_type", nullable = false, length = 30)
    private String actionType; // SUBMIT, APPROVE, REJECT, PROXY_APPROVE, RECALL, AUTO_SKIP, CHANGE_LINE

    @Column(name = "comment", columnDefinition = "TEXT")
    private String comment;

    @Column(name = "logged_at", updatable = false)
    private LocalDateTime loggedAt;

    @PrePersist
    protected void onCreate() {
        this.loggedAt = LocalDateTime.now();
    }
}
