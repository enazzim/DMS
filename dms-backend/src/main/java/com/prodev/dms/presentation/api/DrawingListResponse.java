package com.prodev.dms.presentation.api;

import lombok.Builder;
import lombok.Getter;

import java.time.format.DateTimeFormatter;

@Getter
@Builder
public class DrawingListResponse {
    private String id;
    private String partNo;
    private String partName;
    private String modelGroup;
    private Integer majorVersion;
    private Integer minorVersion;
    private String updatedAt;
    private String drawingType;

    public static DrawingListResponse from(com.prodev.dms.domain.drawing.DrawingHistory history) {
        return DrawingListResponse.builder()
                .id(history.getDrawingMaster().getId())
                .partNo(history.getDrawingMaster().getPartNo())
                .partName(history.getDrawingMaster().getPartName())
                .modelGroup(history.getDrawingMaster().getModelGroup())
                .majorVersion(history.getMajorVersion())
                .minorVersion(history.getMinorVersion())
                .updatedAt(history.getCreatedAt().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")))
                .drawingType(history.getDrawingType())
                .build();
    }
}
