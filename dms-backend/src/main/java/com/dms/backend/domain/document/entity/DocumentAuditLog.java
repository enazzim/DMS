package com.dms.backend.domain.document.entity;

import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "document_audit_logs", indexes = {
    @Index(name = "idx_audit_document_id", columnList = "document_id"),
    @Index(name = "idx_audit_doc_created", columnList = "document_id, created_at DESC"),
    @Index(name = "idx_audit_file_uuid", columnList = "stored_file_uuid")
})
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class DocumentAuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "audit_log_id")
    private Long auditLogId;

    @Column(name = "document_id", nullable = false)
    private Long documentId;

    @Column(name = "action_type", nullable = false, length = 50)
    private String actionType;

    @Column(name = "actor_id", nullable = false)
    private Long actorId;

    @Column(name = "client_ip", length = 45)
    private String clientIp;

    @Column(name = "original_file_name", length = 255)
    private String originalFileName;

    @Column(name = "stored_file_uuid", length = 50)
    private String storedFileUuid;

    @Column(name = "reason", length = 500)
    private String reason;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
