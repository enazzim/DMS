package com.prodev.dms.domain.drawing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DrawingMasterRepository extends JpaRepository<DrawingMaster, String> {

    // 활성 상태(deleted_at IS NULL)의 마스터 중 동일 품번이 존재하는지 확인
    boolean existsByPartNoAndDeletedAtIsNull(String partNo);
    
    Optional<DrawingMaster> findByPartNoAndDeletedAtIsNull(String partNo);
    
    Optional<DrawingMaster> findByPartNo(String partNo);
}
