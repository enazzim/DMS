package com.dms.backend.domain.approval.repository;

import com.dms.backend.domain.approval.entity.ApprovalAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ApprovalAuditLogRepository extends JpaRepository<ApprovalAuditLog, Long> {
    List<ApprovalAuditLog> findByDocumentIdOrderByLoggedAtDesc(Long documentId);
}
