package com.prodev.dms.presentation.api;

import lombok.Builder;
import lombok.Getter;
import java.time.format.DateTimeFormatter;
import com.prodev.dms.domain.drawing.DrawingHistory;

@Getter
@Builder
public class DrawingHistoryResponse {
    private String id;
    private Integer majorVersion;
    private Integer minorVersion;
    private String isLatest;
    private String changeType;
    private String changeReason;
    private String createdAt;

    public static DrawingHistoryResponse from(DrawingHistory h) {
        return DrawingHistoryResponse.builder()
                .id(h.getId())
                .majorVersion(h.getMajorVersion())
                .minorVersion(h.getMinorVersion())
                .isLatest(h.getIsLatest())
                .changeType(h.getChangeType())
                .changeReason(h.getChangeReason())
                .createdAt(h.getCreatedAt().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")))
                .build();
    }
}
