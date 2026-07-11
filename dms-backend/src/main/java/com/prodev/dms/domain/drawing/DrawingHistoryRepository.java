package com.prodev.dms.domain.drawing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DrawingHistoryRepository extends JpaRepository<DrawingHistory, String> {
    
    // 특정 마스터에 속한 이력들을 최신순으로 조회
    List<DrawingHistory> findByDrawingMasterIdOrderByCreatedAtDesc(String drawingMasterId);
    
    // 활성화된(is_latest='Y') 특정 구분(DEV/PROD)의 도면 리스트 조회용 (추후 QueryDSL 등으로 확장 가능)
    List<DrawingHistory> findByDrawingTypeAndIsLatest(String drawingType, String isLatest);

    @org.springframework.data.jpa.repository.Query("SELECT h FROM DrawingHistory h JOIN FETCH h.drawingMaster m WHERE h.isLatest = 'Y' AND m.deletedAt IS NULL ORDER BY m.createdAt DESC")
    List<DrawingHistory> findLatestActiveHistories();

    @org.springframework.data.jpa.repository.Query("SELECT h FROM DrawingHistory h JOIN FETCH h.drawingMaster m WHERE h.isLatest = 'Y' AND m.deletedAt IS NOT NULL ORDER BY m.deletedAt DESC")
    List<DrawingHistory> findLatestDeletedHistories();
}
