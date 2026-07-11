package com.prodev.dms.application.drawing;

import com.prodev.dms.domain.drawing.DrawingHistory;
import com.prodev.dms.domain.drawing.DrawingHistoryRepository;
import com.prodev.dms.domain.drawing.DrawingMaster;
import com.prodev.dms.domain.drawing.DrawingMasterRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class DrawingService {

    private final DrawingMasterRepository drawingMasterRepository;
    private final DrawingHistoryRepository drawingHistoryRepository;

    @Transactional
    public String registerNewDrawing(String partNo, String partName, String modelGroup, String drawingType, String filePath, Long fileSizeBytes) {
        // 1차 방어: 활성 상태(deleted_at IS NULL)의 마스터 중 동일 품번이 존재하는지 체크
        if (drawingMasterRepository.existsByPartNoAndDeletedAtIsNull(partNo)) {
            throw new AlreadyExistsException("이미 등록되어 사용 중인 품번입니다. 새로운 도면 파일은 '수정' 메뉴를 통해 이력을 추가해 주세요.");
        }

        try {
            // 마스터 생성
            DrawingMaster master = DrawingMaster.builder()
                    .partNo(partNo)
                    .partName(partName)
                    .modelGroup(modelGroup)
                    .build();
            
            drawingMasterRepository.save(master);

            // 초기 V1.0 이력 생성
            DrawingHistory history = DrawingHistory.builder()
                    .drawingMaster(master)
                    .drawingType(drawingType)
                    .majorVersion(1)
                    .minorVersion(0)
                    .filePath(filePath)
                    .fileSizeBytes(fileSizeBytes)
                    .changeType("MAJOR")
                    .changeReason("최초 등록")
                    .build();

            drawingHistoryRepository.save(history);
            
            return master.getId();
            
        } catch (DataIntegrityViolationException e) {
            // 2차 방어: 동시에 동일 품번이 인서트될 경우 복합 유니크 제약조건(UNIQUE (part_no, deleted_at))에 의해 예외 발생
            throw new AlreadyExistsException("이미 등록되어 사용 중인 품번입니다. (동시성 방어)");
        }
    }

    @Transactional(readOnly = true)
    public java.util.List<DrawingHistory> getAllLatestDrawings() {
        return drawingHistoryRepository.findLatestActiveHistories();
    }

    @Transactional(readOnly = true)
    public java.util.List<DrawingHistory> getDeletedDrawings() {
        return drawingHistoryRepository.findLatestDeletedHistories();
    }

    @Transactional(readOnly = true)
    public DrawingHistory getLatestHistory(String partNo) {
        DrawingMaster master = drawingMasterRepository.findByPartNoAndDeletedAtIsNull(partNo)
                .orElseThrow(() -> new IllegalArgumentException("해당 품번의 도면을 찾을 수 없습니다: " + partNo));
                
        return drawingHistoryRepository.findByDrawingMasterIdOrderByCreatedAtDesc(master.getId())
                .stream()
                .filter(h -> "Y".equals(h.getIsLatest()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("최신 이력을 찾을 수 없습니다."));
    }

    @Transactional
    public String reviseDrawing(String partNo, String changeType, String changeReason, String filePath, Long fileSizeBytes) {
        DrawingMaster master = drawingMasterRepository.findByPartNoAndDeletedAtIsNull(partNo)
                .orElseThrow(() -> new IllegalArgumentException("해당 품번의 도면을 찾을 수 없습니다: " + partNo));

        DrawingHistory latestHistory = drawingHistoryRepository.findByDrawingMasterIdOrderByCreatedAtDesc(master.getId())
                .stream()
                .filter(h -> "Y".equals(h.getIsLatest()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("최신 이력을 찾을 수 없습니다."));

        latestHistory.markAsOldVersion();

        int newMajor = latestHistory.getMajorVersion();
        int newMinor = latestHistory.getMinorVersion();
        if ("MAJOR".equalsIgnoreCase(changeType)) {
            newMajor++;
            newMinor = 0;
        } else {
            newMinor++;
        }

        DrawingHistory newHistory = DrawingHistory.builder()
                .drawingMaster(master)
                .drawingType(latestHistory.getDrawingType())
                .majorVersion(newMajor)
                .minorVersion(newMinor)
                .filePath(filePath)
                .fileSizeBytes(fileSizeBytes)
                .changeType(changeType)
                .changeReason(changeReason)
                .build();

        drawingHistoryRepository.save(newHistory);
        return master.getId();
    }

    @Transactional
    public void deleteDrawing(String partNo) {
        DrawingMaster master = drawingMasterRepository.findByPartNoAndDeletedAtIsNull(partNo)
                .orElseThrow(() -> new IllegalArgumentException("해당 품번의 도면을 찾을 수 없습니다: " + partNo));
        master.markAsDeleted();
    }

    @Transactional
    public void restoreDrawing(String id) {
        DrawingMaster master = drawingMasterRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 도면을 찾을 수 없습니다: " + id));

        if (drawingMasterRepository.existsByPartNoAndDeletedAtIsNull(master.getPartNo())) {
            throw new IllegalStateException("이미 동일한 품번이 활성 상태로 존재하여 복구할 수 없습니다. 기존 활성 도면을 먼저 삭제해 주세요.");
        }

        master.restore();
    }

    @Transactional
    public void updateDrawingInfo(String id, String partNo, String partName, String modelGroup) {
        DrawingMaster master = drawingMasterRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 도면을 찾을 수 없습니다: " + id));

        if (!master.getPartNo().equals(partNo) && drawingMasterRepository.existsByPartNoAndDeletedAtIsNull(partNo)) {
            throw new IllegalStateException("이미 사용 중인 품번입니다.");
        }

        master.updateInfo(partNo, partName, modelGroup);
    }

    @Transactional
    public void hardDeleteDrawing(String id) {
        DrawingMaster master = drawingMasterRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 도면을 찾을 수 없습니다: " + id));

        java.util.List<DrawingHistory> histories = drawingHistoryRepository.findByDrawingMasterIdOrderByCreatedAtDesc(id);

        for (DrawingHistory history : histories) {
            try {
                java.nio.file.Path path = java.nio.file.Paths.get(history.getFilePath());
                java.nio.file.Files.deleteIfExists(path);
            } catch (java.io.IOException e) {
                // 물리적 파일이 이미 없거나 삭제 실패해도 DB 삭제는 진행
                System.err.println("물리적 파일 삭제 실패: " + history.getFilePath());
            }
        }

        drawingHistoryRepository.deleteAll(histories);
        drawingMasterRepository.delete(master);
    }

    @Transactional(readOnly = true)
    public java.util.List<DrawingHistory> getDrawingHistories(String id) {
        DrawingMaster master = drawingMasterRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("도면을 찾을 수 없습니다."));
        return drawingHistoryRepository.findByDrawingMasterIdOrderByCreatedAtDesc(master.getId());
    }

    @Transactional(readOnly = true)
    public DrawingHistory getHistoryById(String historyId) {
        return drawingHistoryRepository.findById(historyId)
                .orElseThrow(() -> new IllegalArgumentException("이력을 찾을 수 없습니다."));
    }

    @Transactional
    public String promoteToProd(String partNo) {
        DrawingMaster master = drawingMasterRepository.findByPartNoAndDeletedAtIsNull(partNo)
                .orElseThrow(() -> new IllegalArgumentException("도면을 찾을 수 없습니다."));

        DrawingHistory latestHistory = drawingHistoryRepository.findByDrawingMasterIdOrderByCreatedAtDesc(master.getId())
                .stream().filter(h -> "Y".equals(h.getIsLatest())).findFirst()
                .orElseThrow(() -> new IllegalStateException("최신 이력을 찾을 수 없습니다."));

        if ("PROD".equals(latestHistory.getDrawingType())) {
            throw new IllegalStateException("이미 양산품입니다.");
        }

        latestHistory.markAsOldVersion();

        DrawingHistory newHistory = DrawingHistory.builder()
                .drawingMaster(master)
                .drawingType("PROD")
                .majorVersion(1)
                .minorVersion(0)
                .filePath(latestHistory.getFilePath()) 
                .fileSizeBytes(latestHistory.getFileSizeBytes())
                .changeType("MAJOR")
                .changeReason("개발품 -> 양산품 이관")
                .build();

        drawingHistoryRepository.save(newHistory);
        return master.getId();
    }
}
