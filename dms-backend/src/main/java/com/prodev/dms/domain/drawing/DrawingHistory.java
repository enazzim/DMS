package com.prodev.dms.domain.drawing;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.GenericGenerator;

import java.time.LocalDateTime;

@Entity
@Table(name = "drawing_history")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DrawingHistory {

    @Id
    @GeneratedValue(generator = "uuid2")
    @GenericGenerator(name = "uuid2", strategy = "uuid2")
    @Column(columnDefinition = "VARCHAR(36)")
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "drawing_master_id", nullable = false)
    private DrawingMaster drawingMaster;

    @Column(name = "drawing_type", length = 10)
    private String drawingType; // DEV or PROD

    @Column(name = "major_version", nullable = false)
    private Integer majorVersion;

    @Column(name = "minor_version", nullable = false)
    private Integer minorVersion;

    @Column(name = "file_path", nullable = false, length = 500)
    private String filePath;

    @Column(name = "file_size_bytes", nullable = false)
    private Long fileSizeBytes;

    @Column(name = "is_latest", length = 1)
    private String isLatest; // Y or N

    @Column(name = "change_type", length = 20)
    private String changeType; // MAJOR or MINOR

    @Column(name = "change_reason", columnDefinition = "TEXT")
    private String changeReason;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public DrawingHistory(DrawingMaster drawingMaster, String drawingType, Integer majorVersion, Integer minorVersion, 
                          String filePath, Long fileSizeBytes, String changeType, String changeReason) {
        this.drawingMaster = drawingMaster;
        this.drawingType = drawingType;
        this.majorVersion = majorVersion;
        this.minorVersion = minorVersion;
        this.filePath = filePath;
        this.fileSizeBytes = fileSizeBytes;
        this.changeType = changeType;
        this.changeReason = changeReason;
        this.isLatest = "Y"; // 생성 시 기본적으로 최신 버전으로 설정
    }

    public void markAsOldVersion() {
        this.isLatest = "N";
    }
}
