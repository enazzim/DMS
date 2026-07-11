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
@Table(
    name = "drawing_master",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "UQ_Drawing_PartNo_DeletedAt",
            columnNames = {"part_no", "deleted_at"}
        )
    }
)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DrawingMaster {

    @Id
    @GeneratedValue(generator = "uuid2")
    @GenericGenerator(name = "uuid2", strategy = "uuid2")
    @Column(columnDefinition = "VARCHAR(36)")
    private String id;

    @Column(name = "part_no", nullable = false, length = 50)
    private String partNo;

    @Column(name = "part_name", nullable = false, length = 100)
    private String partName;

    @Column(name = "model_group", nullable = false, length = 50)
    private String modelGroup;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Builder
    public DrawingMaster(String partNo, String partName, String modelGroup) {
        this.partNo = partNo;
        this.partName = partName;
        this.modelGroup = modelGroup;
    }

    public void markAsDeleted() {
        this.deletedAt = LocalDateTime.now();
    }

    public void restore() {
        this.deletedAt = null;
    }

    public void updateInfo(String partNo, String partName, String modelGroup) {
        this.partNo = partNo;
        this.partName = partName;
        this.modelGroup = modelGroup;
    }
}
