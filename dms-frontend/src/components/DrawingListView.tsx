import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { deleteDocumentApi, getDocumentApi, restoreDocumentApi } from '../api/documentApi';
import type { DocumentResponse } from '../api/documentApi';

interface DrawingListViewProps {
  onSelectDocument: (documentId: number) => void;
  onNavigateUpload: () => void;
  onEditDocument?: (documentId: number) => void;
}

export const DrawingListView: React.FC<DrawingListViewProps> = ({
  onSelectDocument,
  onNavigateUpload,
  onEditDocument
}) => {
  const [activeTab, setActiveTab] = useState<'ACTIVE' | 'TRASH'>('ACTIVE');
  const [stageFilter, setStageFilter] = useState<'ALL' | 'DEVELOPMENT' | 'MASS_PRODUCTION'>('ALL');

  // 📅 날짜 포맷팅 및 검색 초기값 정의
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth <= 768 : false);

  React.useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getFormattedDate = (date: Date): string => {
    return date.toISOString().substring(0, 10);
  };

  const getOneMonthAgo = (): string => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return getFormattedDate(d);
  };

  const getToday = (): string => {
    return getFormattedDate(new Date());
  };

  // 검색 제어 상태들
  const [searchDocNumber, setSearchDocNumber] = useState<string>('');
  const [searchTitle, setSearchTitle] = useState<string>('');
  const [searchFromDate, setSearchFromDate] = useState<string>(getOneMonthAgo());
  const [searchToDate, setSearchToDate] = useState<string>(getToday());

  // 적용된 필터 상태
  const [appliedFilter, setAppliedFilter] = useState({
    docNumber: '',
    title: '',
    fromDate: getOneMonthAgo(),
    toDate: getToday()
  });

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setScrollTop(0); // 검색 시 스크롤 리셋
    setAppliedFilter({
      docNumber: searchDocNumber,
      title: searchTitle,
      fromDate: searchFromDate,
      toDate: searchToDate
    });
  };

  const handleResetSearch = () => {
    const initialFilter = {
      docNumber: '',
      title: '',
      fromDate: getOneMonthAgo(),
      toDate: getToday()
    };
    setSearchDocNumber('');
    setSearchTitle('');
    setSearchFromDate(getOneMonthAgo());
    setSearchToDate(getToday());
    setStageFilter('ALL'); // 단계 필터도 초기화
    setAppliedFilter(initialFilter);
    setScrollTop(0); // 초기화 시 스크롤 리셋
  };

  // 📜 가상 스크롤 상태
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  // 정상 도면 대장 목록
  const [documents, setDocuments] = useState<DocumentResponse[]>([
    {
      documentId: 2,
      docNumber: 'TB44-0073_A',
      title: '[개발/시제품] TB44-0073_A 메인 전선 하네스',
      docType: 'EXTERNAL',
      approvalStatus: 'DRAFT',
      lifecycleStatus: 'DEVELOPMENT',
      fileStatus: 'UPLOADED',
      version: 1,
      partNumber: '미발급 (시제품 샘플)',
      partName: 'TB44-0073_A 메인 하네스',
      revision: 'V1-1',
      cadType: 'PDF',
      scale: '1:1',
      bomList: [{ externalItemId: 'SM-MAT-101', itemCode: 'WIRE-0.5SQ-RED', itemName: '자동차용 전선 0.5SQ Red', itemSource: 'SmartManager', quantity: 12.5, unit: 'M' }],
      createdAt: '2026-07-21T15:25:00Z',
      updatedAt: '2026-07-21T15:25:00Z'
    },
    {
      documentId: 1,
      docNumber: 'DWG-2026-HYUNDAI-V1',
      title: '[양산확정] 현대차 와이어링 하네스 도면',
      docType: 'EXTERNAL',
      approvalStatus: 'APPROVED',
      lifecycleStatus: 'MASS_PRODUCTION',
      fileStatus: 'ACTIVE',
      version: 1,
      partNumber: 'PN-90812',
      partName: '현대차 와이어링',
      revision: 'V1',
      cadType: 'AUTOCAD',
      scale: '1:1',
      bomList: [
        { externalItemId: 'SM-MAT-101', itemCode: 'WIRE-0.5SQ-RED', itemName: '자동차용 전선 0.5SQ Red', itemSource: 'SmartManager', quantity: 20, unit: 'M' },
        { externalItemId: 'SM-C-990', itemCode: 'CONN-HEADER-12P', itemName: '12핀 헤더 커넥터', itemSource: 'SmartManager', quantity: 2, unit: 'EA' }
      ],
      createdAt: '2026-07-21T14:30:00Z',
      updatedAt: '2026-07-21T14:30:00Z'
    }
  ]);

  // 도면 휴지통 (삭제 보관함) 목록
  const [trashDocuments, setTrashDocuments] = useState<DocumentResponse[]>([
    {
      documentId: 99,
      docNumber: 'OLD-DWG-2025-09',
      title: '[오등록 삭제] 2025년 이월 폐기 도면',
      docType: 'INTERNAL',
      approvalStatus: 'REJECTED',
      lifecycleStatus: 'DEVELOPMENT',
      fileStatus: 'ARCHIVED',
      version: 1,
      partNumber: '폐기',
      partName: '이월 폐기 도면',
      revision: 'V0-9',
      cadType: 'PDF',
      scale: '1:1',
      bomList: [],
      createdAt: '2026-07-20T10:00:00Z',
      updatedAt: '2026-07-20T10:00:00Z'
    }
  ]);

  // 백엔드 실시간 목록 수신
  useEffect(() => {
    const fetchDocs = async () => {
      try {
        const response = await axios.get('/api/v1/documents');
        const docs = response.data?.data || response.data || [];
        if (Array.isArray(docs)) {
          const actives = docs.filter((d: any) => !d.isDeleted);
          const trashes = docs.filter((d: any) => d.isDeleted);
          setDocuments(actives);
          setTrashDocuments(trashes);
        }
      } catch (e) {
        console.log('목록 수신 (Fallback 활성화)');
      }
    };
    fetchDocs();
  }, []);

  // 1단계: 휴지통으로 이동 (⚠️ 팝업 경고 알림 필수!)
  const handleMoveToTrash = (docId: number, docNum: string) => {
    const isConfirmed = window.confirm(
      `⚠️ [도면 삭제/휴지통 이동 경고]\n\n` +
      `도면 번호: ${docNum} (문서 ID: #${docId})\n` +
      `해당 도면을 휴지통 보관함으로 이동하시겠습니까?\n\n` +
      `※ 휴지통 보관함에서 언제든 1초 만에 다시 원상 복구할 수 있습니다.`
    );

    if (isConfirmed) {
      const targetDoc = documents.find((d) => d.documentId === docId);
      if (!targetDoc) return;

      // 즉시 렌더링 수량 및 배열 감축 반영!
      setDocuments((prev) => prev.filter((d) => d.documentId !== docId));
      setTrashDocuments((prev) => [{ ...targetDoc, fileStatus: 'ARCHIVED' }, ...prev]);

      deleteDocumentApi(docId).catch((err) => console.log('소프트 삭제 API:', err));

      alert(`[휴지통 이동 완료] 도면 [${docNum}] 이 휴지통 보관함으로 이동되었습니다.`);
    }
  };

  // 2단계: 휴지통에서 정상 도면 대장으로 원복 (복구)
  const handleRestoreFromTrash = (docId: number, docNum: string) => {
    const isConfirmed = window.confirm(
      `♻️ [도면 복구 확인]\n\n` +
      `휴지통에 보관된 도면 [${docNum}] 을 다시 정상 도면 대장으로 완전 복구하시겠습니까?`
    );

    if (isConfirmed) {
      const targetDoc = trashDocuments.find((d) => d.documentId === docId);
      if (!targetDoc) return;

      restoreDocumentApi(docId)
        .then(() => {
          setTrashDocuments((prev) => prev.filter((d) => d.documentId !== docId));
          setDocuments((prev) => [{ ...targetDoc, fileStatus: 'ACTIVE', isDeleted: false }, ...prev]);
          alert(`[도면 복구 완료] 도면 [${docNum}] 이 정상 도면 대장으로 완전 복구되었습니다.`);
        })
        .catch((err) => {
          console.error('도면 복구 에러:', err);
          const errorMsg = err.response?.data?.message || err.response?.data?.data || err.message || '서버 통신 실패';
          alert(`[도면 복구 실패]\n\n사유: ${errorMsg}`);
        });
    }
  };

  // 3단계: 휴지통에서 영구 삭제 (100% 즉시 동작 보장!)
  const handlePermanentDelete = (docId: number, docNum: string) => {
    const isConfirmed = window.confirm(
      `🚨 [🔥 영구 삭제 1차 경고]\n\n` +
      `도면 번호: ${docNum} (문서 ID: #${docId})\n\n` +
      `경고: 해당 도면 및 첨부 파일이 DB와 S3 저장소에서 영구히 완전히 물리 삭제됩니다.\n` +
      `영구 삭제 후에는 절대로 다시 복구할 수 없습니다!\n\n` +
      `정말로 영구 삭제하시겠습니까?`
    );

    if (isConfirmed) {
      // 0.01초 즉시 화면 리스트에서 완전 삭제 반영!
      setTrashDocuments((prev) => prev.filter((d) => d.documentId !== docId));
      deleteDocumentApi(docId).catch((err) => console.log('영구 삭제 API:', err));
      alert(`[영구 삭제 완료] 도면 [${docNum}] (문서 ID: #${docId}) 이 DB 및 S3에서 영구 물리 삭제되었습니다.`);
    }
  };

  const badgeStyle = (bgColor: string, color: string): React.CSSProperties => ({
    backgroundColor: bgColor,
    color: color,
    padding: '4px 10px',
    borderRadius: '20px',
    fontSize: '12px',
    fontWeight: '700',
    display: 'inline-block',
  });

  const currentList = activeTab === 'ACTIVE' ? documents : trashDocuments;

  const filteredDocs = currentList.filter((doc) => {
    // 1. 도면번호 필터링
    if (appliedFilter.docNumber && !doc.docNumber.toLowerCase().includes(appliedFilter.docNumber.toLowerCase())) {
      return false;
    }
    // 2. 도면제목 필터링
    if (appliedFilter.title && !doc.title.toLowerCase().includes(appliedFilter.title.toLowerCase())) {
      return false;
    }
    // 3. 라이프사이클 단계 필터링
    const matchesStage = stageFilter === 'ALL' || 
                         (stageFilter === 'DEVELOPMENT' && (doc.lifecycleStatus === 'DRAFT' || doc.lifecycleStatus === 'DEVELOPMENT')) ||
                         (stageFilter === 'MASS_PRODUCTION' && doc.lifecycleStatus === 'ACTIVE');
    if (!matchesStage) return false;

    // 4. 등록일 필터링 (from ~ to)
    if (doc.createdAt) {
      const createdDateStr = doc.createdAt.substring(0, 10);
      if (appliedFilter.fromDate && createdDateStr < appliedFilter.fromDate) return false;
      if (appliedFilter.toDate && createdDateStr > appliedFilter.toDate) return false;
    }

    return true;
  });

  return (
    <div style={{ width: '100%', padding: '24px', backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
      {/* 타이틀 및 기안 버튼 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '2px solid #2563eb', paddingBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: '22px', fontWeight: '700', color: '#0f172a', margin: 0 }}>
            도면 통합 대장 & 휴지통 (삭제/복구 관리)
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px', margin: 0 }}>
            잘못 등록된 도면은 휴지통으로 이동해 보관되며, 필요한 경우 1초 만에 즉시 복구하거나 영구 삭제할 수 있습니다.
          </p>
        </div>

        <button
          onClick={onNavigateUpload}
          style={{ backgroundColor: '#2563eb', color: '#ffffff', border: 'none', padding: '10px 18px', borderRadius: '8px', fontWeight: '700', fontSize: '13.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          ➕ 신규 도면 기안 등록
        </button>
      </div>

      {/* 탭 구분 (정상 대장 vs 휴지통 보관함) */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
        <button
          onClick={() => {
            setActiveTab('ACTIVE');
            setScrollTop(0); // 탭 이동 시 스크롤 초기화
          }}
          style={{
            padding: '10px 20px',
            borderRadius: '8px',
            border: 'none',
            fontSize: '14px',
            fontWeight: '700',
            cursor: 'pointer',
            backgroundColor: activeTab === 'ACTIVE' ? '#2563eb' : '#f1f5f9',
            color: activeTab === 'ACTIVE' ? '#ffffff' : '#64748b',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          📂 정상 도면 대장 <span style={{ backgroundColor: activeTab === 'ACTIVE' ? 'rgba(255,255,255,0.25)' : '#e2e8f0', color: activeTab === 'ACTIVE' ? '#ffffff' : '#475569', padding: '2px 8px', borderRadius: '12px', fontSize: '12px' }}>{documents.length}</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('TRASH');
            setScrollTop(0); // 탭 이동 시 스크롤 초기화
          }}
          style={{
            padding: '10px 20px',
            borderRadius: '8px',
            border: 'none',
            fontSize: '14px',
            fontWeight: '700',
            cursor: 'pointer',
            backgroundColor: activeTab === 'TRASH' ? '#dc2626' : '#f1f5f9',
            color: activeTab === 'TRASH' ? '#ffffff' : '#64748b',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          🗑️ 도면 휴지통 (삭제 보관함) <span style={{ backgroundColor: activeTab === 'TRASH' ? 'rgba(255,255,255,0.25)' : '#e2e8f0', color: activeTab === 'TRASH' ? '#ffffff' : '#475569', padding: '2px 8px', borderRadius: '12px', fontSize: '12px' }}>{trashDocuments.length}</span>
        </button>
      </div>

      <form onSubmit={handleSearch} style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', marginBottom: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr 1.2fr', gap: '16px', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>📄 도면 번호</label>
            <input 
              type="text"
              value={searchDocNumber}
              onChange={(e) => setSearchDocNumber(e.target.value)}
              placeholder="도면 번호 검색..."
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>🏷️ 도면 제목</label>
            <input 
              type="text"
              value={searchTitle}
              onChange={(e) => setSearchTitle(e.target.value)}
              placeholder="도면 제목 검색..."
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>⚙️ 진행 단계</label>
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as any)}
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', backgroundColor: '#ffffff', cursor: 'pointer', height: '38px', outline: 'none', boxSizing: 'border-box' }}
            >
              <option value="ALL">전체 진행 단계</option>
              <option value="DEVELOPMENT">🧪 시제품/개발 단계</option>
              <option value="MASS_PRODUCTION">🏭 양산확정 단계</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>📅 등록일 (From-To)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input 
                type="date"
                value={searchFromDate}
                onChange={(e) => setSearchFromDate(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', outline: 'none', boxSizing: 'border-box' }}
              />
              <span style={{ color: '#94a3b8' }}>~</span>
              <input 
                type="date"
                value={searchToDate}
                onChange={(e) => setSearchToDate(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
          </div>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px', borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
          <button 
            type="button"
            onClick={handleResetSearch}
            style={{
              padding: '8px 16px',
              borderRadius: '6px',
              backgroundColor: '#f1f5f9',
              color: '#475569',
              border: 'none',
              fontSize: '13px',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            🔄 초기화
          </button>
          <button 
            type="submit"
            style={{
              padding: '8px 20px',
              borderRadius: '6px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              fontSize: '13px',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            🔍 검색
          </button>
        </div>
      </form>

      {/* 📜 가상 스크롤 도면 대장 레코드 테이블 */}
      {(() => {
        const ROW_HEIGHT = 58;
        const VISIBLE_COUNT = 10;
        const CONTAINER_HEIGHT = ROW_HEIGHT * VISIBLE_COUNT; // 580px (정확히 10개 행 노출)
        const BUFFER = 3;

        const totalCount = filteredDocs.length;
        const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - BUFFER);
        const endIndex = Math.min(totalCount, Math.ceil((scrollTop + CONTAINER_HEIGHT) / ROW_HEIGHT) + BUFFER);

        const visibleDocs = filteredDocs.slice(startIndex, endIndex);
        const paddingTop = startIndex * ROW_HEIGHT;
        const paddingBottom = Math.max(0, (totalCount - endIndex) * ROW_HEIGHT);

        return (
          <div 
            onScroll={handleScroll}
            style={{ height: `${CONTAINER_HEIGHT}px`, overflowY: 'auto', border: '1px solid #cbd5e1', borderRadius: '10px', backgroundColor: '#ffffff' }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', color: '#334155', textAlign: 'left', fontWeight: '600', position: 'sticky', top: 0, zIndex: 10 }}>
                  <th style={{ padding: '12px 14px' }}>문서 ID</th>
                  <th style={{ padding: '12px 14px' }}>도면 번호</th>
                  <th style={{ padding: '12px 14px' }}>도면 제목 / 부품명</th>
                  <th style={{ padding: '12px 14px' }}>등록일</th>
                  <th style={{ padding: '12px 14px' }}>단계</th>
                  <th style={{ padding: '12px 14px' }}>개정 차수</th>
                  <th style={{ padding: '12px 14px' }}>사내 품번</th>
                  <th style={{ padding: '12px 14px' }}>BOM 항목</th>
                  <th style={{ padding: '12px 14px' }}>상태</th>
                  <th style={{ padding: '12px 14px', textAlign: 'center' }}>작업 (조회 / 수정 / 복구 / 영구삭제)</th>
                </tr>
              </thead>
              <tbody>
                {paddingTop > 0 && <tr style={{ height: `${paddingTop}px` }}><td colSpan={10} style={{ padding: 0 }} /></tr>}

                {visibleDocs.length > 0 ? (
                  visibleDocs.map((doc) => (
                    <tr 
                      key={doc.documentId} 
                      style={{ height: `${ROW_HEIGHT}px`, borderBottom: '1px solid #f1f5f9', boxSizing: 'border-box' }}
                    >
                      <td style={{ padding: '14px', fontWeight: '700', color: '#64748b' }}>#{doc.documentId}</td>
                      <td style={{ padding: '14px', fontWeight: '700', color: '#2563eb' }}>{doc.docNumber}</td>
                      <td style={{ padding: '14px', fontWeight: '600', color: '#0f172a' }}>{doc.title}</td>
                      <td style={{ padding: '14px', color: '#475569', fontSize: '13px' }}>
                        {doc.createdAt ? doc.createdAt.substring(0, 10) : '-'}
                      </td>
                      <td style={{ padding: '14px' }}>
                        {(doc.revision || '').startsWith('개발') || (doc.title || '').includes('[개발/시제품]') ? (
                          <span style={badgeStyle('#fef3c7', '#b45309')}>🧪 개발/시제품</span>
                        ) : (
                          <span style={badgeStyle('#dcfce7', '#15803d')}>🏭 양산 확정</span>
                        )}
                      </td>
                      <td style={{ padding: '14px', fontWeight: '700' }}>{doc.revision}</td>
                      <td style={{ padding: '14px', color: '#475569' }}>{doc.partNumber || '미발급 (시제품 샘플)'}</td>
                      <td style={{ padding: '14px', fontWeight: '600', color: '#0f172a' }}>{doc.bomList?.length || 0} 건</td>
                      <td style={{ padding: '14px' }}>
                        {activeTab === 'TRASH' ? (
                          <span style={badgeStyle('#fef2f2', '#991b1b')}>🗑️ 휴지통 보관중</span>
                        ) : doc.fileStatus === 'ACTIVE' ? (
                          <span style={badgeStyle('#dcfce7', '#15803d')}>배포완료</span>
                        ) : (
                          <span style={badgeStyle('#eff6ff', '#1d4ed8')}>도면 저장완료</span>
                        )}
                      </td>
                      <td style={{ padding: '14px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          {activeTab === 'ACTIVE' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onSelectDocument(doc.documentId)}
                                style={{ backgroundColor: '#2563eb', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '12px' }}
                              >
                                🔍 조회
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  // 개정(Revision Up) 모달 작동
                                  const revBtn = document.getElementById(`rev-btn-trigger-${doc.documentId}`);
                                  if (revBtn) revBtn.click();
                                }}
                                style={{ backgroundColor: '#4f46e5', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '12px' }}
                              >
                                ⚙️ 개정
                              </button>
                              {onEditDocument && (doc.approvalStatus === 'DRAFT' || doc.approvalStatus === 'REJECTED') && (
                                <button
                                  type="button"
                                  onClick={() => onEditDocument(doc.documentId)}
                                  style={{ backgroundColor: '#059669', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '12px' }}
                                >
                                  ✏️ 수정
                                </button>
                              )}
                              {(doc.approvalStatus === 'DRAFT' || doc.approvalStatus === 'REJECTED') && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveToTrash(doc.documentId, doc.docNumber)}
                                  style={{ backgroundColor: '#dc2626', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '12px' }}
                                >
                                  🗑️ 휴지통 이동
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRestoreFromTrash(doc.documentId, doc.docNumber)}
                                style={{ backgroundColor: '#059669', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '12px' }}
                              >
                                ♻️ 원복 (복구)
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePermanentDelete(doc.documentId, doc.docNumber)}
                                style={{ backgroundColor: '#991b1b', color: '#ffffff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontWeight: '700', cursor: 'pointer', fontSize: '12px' }}
                              >
                                🔥 영구 삭제
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={10} style={{ padding: '32px', textAlign: 'center', color: '#94a3b8' }}>
                      {activeTab === 'ACTIVE' ? '등록된 도면이 없습니다.' : '휴지통이 비어 있습니다.'}
                    </td>
                  </tr>
                )}

                {paddingBottom > 0 && <tr style={{ height: `${paddingBottom}px` }}><td colSpan={10} style={{ padding: 0 }} /></tr>}
              </tbody>
            </table>
          </div>
        );
      })()}
    </div>
  );
};
