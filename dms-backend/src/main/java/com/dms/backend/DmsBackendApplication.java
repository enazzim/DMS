package com.dms.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;

@SpringBootApplication
public class DmsBackendApplication {

    public static void main(String[] args) {
        try {
            Connection conn = DriverManager.getConnection(
                "jdbc:mariadb://localhost:3306/dms_db?useUnicode=true&characterEncoding=UTF-8",
                "root",
                "1111"
            );
            Statement stmt = conn.createStatement();
            try {
                // 데이터 정합성을 위한 테이블 초기 클린업 재생성 (BIGINT 변환)
                stmt.execute("SET FOREIGN_KEY_CHECKS = 0");
                stmt.execute("DROP TABLE IF EXISTS approval_lines");
                stmt.execute("DROP TABLE IF EXISTS approvals");
                stmt.execute("DROP TABLE IF EXISTS approval_audit_logs");
                stmt.execute("SET FOREIGN_KEY_CHECKS = 1");

                stmt.execute("CREATE TABLE IF NOT EXISTS approvals (" +
                             "id BIGINT NOT NULL AUTO_INCREMENT, " +
                             "document_id BIGINT NOT NULL, " +
                             "current_step INT NOT NULL DEFAULT 1, " +
                             "status VARCHAR(20) NOT NULL, " +
                             "created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, " +
                             "updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, " +
                             "PRIMARY KEY (id), " +
                             "CONSTRAINT UQ_Approval_Doc UNIQUE (document_id)" +
                             ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
                stmt.execute("CREATE TABLE IF NOT EXISTS approval_lines (" +
                             "id BIGINT NOT NULL AUTO_INCREMENT, " +
                             "approval_id BIGINT NOT NULL, " +
                             "step_no INT NOT NULL, " +
                             "approver_id VARCHAR(50) NOT NULL, " +
                             "status VARCHAR(20) NOT NULL, " +
                             "receiver_type VARCHAR(20) NOT NULL, " +
                             "parallel_group VARCHAR(50) NULL, " +
                             "parallel_policy VARCHAR(10) NOT NULL DEFAULT 'ALL', " +
                             "delegate_user_id VARCHAR(50) NULL, " +
                             "delegate_start_date TIMESTAMP NULL, " +
                             "delegate_end_date TIMESTAMP NULL, " +
                             "approved_at TIMESTAMP NULL, " +
                             "comment TEXT NULL, " +
                             "PRIMARY KEY (id), " +
                             "CONSTRAINT FK_Line_Approval FOREIGN KEY (approval_id) REFERENCES approvals(id) ON DELETE CASCADE" +
                             ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
                stmt.execute("CREATE TABLE IF NOT EXISTS approval_audit_logs (" +
                             "log_id BIGINT NOT NULL AUTO_INCREMENT, " +
                             "document_id BIGINT NOT NULL, " +
                             "step_no INT NOT NULL, " +
                             "actor_id VARCHAR(50) NOT NULL, " +
                             "action_type VARCHAR(30) NOT NULL, " +
                             "comment TEXT NULL, " +
                             "logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, " +
                             "PRIMARY KEY (log_id)" +
                             ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
                System.out.println("[DB SELF-HEALING] approvals, lines, audit_logs schema generated/verified (BIGINT).");
            } catch (Exception e) {
                System.out.println("[DB SELF-HEALING] Approval tables DDL error: " + e.getMessage());
            }
            try {
                stmt.execute("ALTER TABLE drawing_details MODIFY COLUMN part_number VARCHAR(100) NULL");
                System.out.println("[DB SELF-HEALING] drawing_details.part_number modified to nullable.");
            } catch (Exception ignored) {}
            try {
                stmt.execute("ALTER TABLE drawing_boms ADD COLUMN child_document_id BIGINT NULL");
                stmt.execute("ALTER TABLE drawing_boms ADD CONSTRAINT fk_bom_child_doc FOREIGN KEY (child_document_id) REFERENCES documents (document_id)");
                System.out.println("[DB SELF-HEALING] drawing_boms.child_document_id column and foreign key added.");
            } catch (Exception ignored) {}
            try {
                stmt.executeQuery("SELECT document_id FROM documents LIMIT 1");
            } catch (Exception e) {
                System.out.println("[DB SELF-HEALING] Legacy database schema detected. Dropping legacy tables...");
                stmt.execute("SET FOREIGN_KEY_CHECKS = 0");
                stmt.execute("DROP TABLE IF EXISTS drawings");
                stmt.execute("DROP TABLE IF EXISTS documents");
                stmt.execute("DROP TABLE IF EXISTS drawing_details");
                stmt.execute("DROP TABLE IF EXISTS drawing_boms");
                stmt.execute("DROP TABLE IF EXISTS document_audit_logs");
                stmt.execute("SET FOREIGN_KEY_CHECKS = 1");
                System.out.println("[DB SELF-HEALING] Legacy tables dropped successfully. Hibernate will re-create them.");
            }
            stmt.close();
            conn.close();
        } catch (Exception e) {
            System.out.println("[DB SELF-HEALING] DB connection skip/error: " + e.getMessage());
        }

        SpringApplication.run(DmsBackendApplication.class, args);
    }
}
