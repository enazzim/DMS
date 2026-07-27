package com.dms.backend.domain.approval.entity;

import lombok.*;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "approval_lines")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class ApprovalLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "approval_id", nullable = false)
    private Approval approval;

    @Column(name = "step_no", nullable = false)
    private Integer stepNo;

    @Column(name = "approver_id", nullable = false, length = 50)
    private String approverId;

    @Column(name = "status", nullable = false, length = 20)
    private String status; // WAITING, PENDING, APPROVED, REJECTED, SKIPPED, CANCELLED

    @Column(name = "receiver_type", nullable = false, length = 20)
    private String receiverType; // APPROVER, REFERENCE, RECEIVER

    @Column(name = "parallel_group", length = 50)
    private String parallelGroup;

    @Column(name = "parallel_policy", nullable = false, length = 10)
    @Builder.Default
    private String parallelPolicy = "ALL"; // ALL, ANY

    @Column(name = "delegate_user_id", length = 50)
    private String delegateUserId;

    @Column(name = "delegate_start_date")
    private LocalDateTime delegateStartDate;

    @Column(name = "delegate_end_date")
    private LocalDateTime delegateEndDate;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @Column(name = "comment", columnDefinition = "TEXT")
    private String comment;
}
