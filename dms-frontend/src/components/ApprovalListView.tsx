import React, { useState, useEffect } from 'react';
import { getAllDocumentsApi, type DocumentResponse } from '../api/documentApi';
import { getApprovalLinesApi, recallApprovalApi, type ApprovalLineResponse } from '../api/approvalApi';

export function ApprovalListView() {
  const [docList, setDocList] = useState<DocumentResponse[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentResponse | null>(null);
  const [approvalLines, setApprovalLines] = useState<ApprovalLineResponse[]>([]);

  const [currentUserId, setCurrentUserId] = useState<number>(1); // 1: 기안자 시뮬레이션
  const [recallReason, setRecallReason] = useState<string>('');
  
  const [msg, setMsg] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  // 📅 날짜 헬퍼 및 검색 초기값 정의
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
  const [searchTitle, setSearchTitle] = useState<string>('');
  const [searchStatus, setSearchStatus] = useState<string>('UNAPPROVED');
  const [searchFromDate, setSearchFromDate] = useState<string>(getOneMonthAgo());
  const [searchToDate, setSearchToDate] = useState<string>(getToday());

  // 적용된 필터 상태
  const [appliedFilter, setAppliedFilter] = useState({
    title: '',
    status: 'UNAPPROVED',
    fromDate: getOneMonthAgo(),
    toDate: getToday()
  });

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setScrollTop(0); // 검색 시 스크롤 리셋
    setAppliedFilter({
      title: searchTitle,
      status: searchStatus,
      fromDate: searchFromDate,
      toDate: searchToDate
    });
  };

  const handleResetSearch = () => {
    const initialFilter = {
      title: '',
      status: 'UNAPPROVED',
      fromDate: getOneMonthAgo(),
      toDate: getToday()
    };
    setSearchTitle('');
    setSearchStatus('UNAPPROVED');
    setSearchFromDate(getOneMonthAgo());
    setSearchToDate(getToday());
    setAppliedFilter(initialFilter);
    setScrollTop(0); // 초기화 시 스크롤 리셋
  };

  // 📜 가상 스크롤 상태
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const getApprovalStatusKo = (status: string): string => {
    switch (status) {
      case 'DRAFT': return '임시저장';
      case 'UNDER_REVIEW': return '결재중';
      case 'APPROVED': return '결재완료';
      case 'REJECTED': return '반려';
      case 'CANCELLED': return '회수/취소';
      default: return status;
    }
  };

  const loadDocuments = async () => {
    try {
      const data = await getAllDocumentsApi();
      // 검색 필터링 범위 확보를 위해 필터를 걸지 않고 전체 적재
      setDocList(data);
    } catch (e) {
      console.error(e);
    }
  };

  const loadApprovalLines = async (docId: number) => {
    try {
      const lines = await getApprovalLinesApi(docId);
      setApprovalLines(lines);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const handleSelectDoc = (doc: DocumentResponse) => {
    setSelectedDoc(doc);
    loadApprovalLines(doc.documentId);
    setMsg('');
    setRecallReason('');
  };

  const handleRecall = async () => {
    if (!selectedDoc) return;
    if (!recallReason.trim()) {
      alert("회수 사유를 입력하십시오.");
      return;
    }

    setIsProcessing(true);
    setMsg('');
    try {
      await recallApprovalApi(selectedDoc.documentId, {
        actorId: currentUserId.toString(),
        reason: recallReason
      });
      setMsg("✅ 결재 기안 회수가 완료되었습니다. 문서가 DRAFT 상태로 원복되었습니다.");
      loadDocuments();
      setSelectedDoc(null);
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.message;
      setMsg(`⚠️ 회수 실패: ${errMsg}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // 회수 조건 충족 검증: 기안 심사역 노드들이 아무도 결재 행위(APPROVED/REJECTED)를 완료하지 않고 WAITING/PENDING 상태여야 함
  const canBeRecalled = () => {
    if (!selectedDoc) return false;
    if (selectedDoc.approvalStatus !== 'UNDER_REVIEW') return false;
    
    // 결재 라인이 승인/반려된 흔적이 있는지 점검
    const hasProcessed = approvalLines.some(l => l.stepStatus === 'APPROVED' || l.stepStatus === 'REJECTED');
    return !hasProcessed;
  };

  const statusBadgeStyle = (status: string): React.CSSProperties => {
    let bg = '#e2e8f0';
    let color = '#475569';
    if (status === 'APPROVED' || status === 'ACTIVE') {
      bg = '#d1fae5';
      color = '#065f46';
    } else if (status === 'REJECTED') {
      bg = '#fee2e2';
      color = '#991b1b';
    } else if (status === 'UNDER_REVIEW' || status === 'PENDING') {
      bg = '#fef3c7';
      color = '#92400e';
    } else if (status === 'SKIPPED') {
      bg = '#e0f2fe';
      color = '#0369a1';
    } else if (status === 'CANCELLED') {
      bg = '#f1f5f9';
      color = '#64748b';
    }
    return {
      fontSize: '11px',
      padding: '3px 8px',
      borderRadius: '20px',
      fontWeight: 600,
      backgroundColor: bg,
      color: color,
      textTransform: 'uppercase'
    };
  };

  const selectBoxStyle: React.CSSProperties = {
    padding: '8px 12px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '14px',
    fontWeight: 500,
    outline: 'none',
    cursor: 'pointer'
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 12px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '13.5px',
    outline: 'none',
    boxSizing: 'border-box'
  };

  // 실시간 다차원 필터링 연산
  const filteredList = docList.filter(doc => {
    // 1. 제목 필터
    if (appliedFilter.title && !doc.title.toLowerCase().includes(appliedFilter.title.toLowerCase())) {
      return false;
    }
    // 2. 결재 상태 필터 (UNAPPROVED = APPROVED 제외 전체)
    if (appliedFilter.status === 'UNAPPROVED') {
      if (doc.approvalStatus === 'APPROVED') return false;
    } else if (appliedFilter.status !== 'ALL') {
      if (doc.approvalStatus !== appliedFilter.status) return false;
    }
    // 3. 등록일 필터 (From-To)
    if (doc.createdAt) {
      const createdDateStr = doc.createdAt.substring(0, 10);
      if (appliedFilter.fromDate && createdDateStr < appliedFilter.fromDate) return false;
      if (appliedFilter.toDate && createdDateStr > appliedFilter.toDate) return false;
    }
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 사용자 세션 스위칭 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f1f5f9', padding: '12px 20px', borderRadius: '10px' }}>
        <div>
          <span style={{ fontSize: '14px', fontWeight: 600, color: '#475569', marginRight: '10px' }}>👤 기안자 세션 시뮬레이션:</span>
          <select 
            value={currentUserId} 
            onChange={(e) => setCurrentUserId(parseInt(e.target.value))}
            style={selectBoxStyle}
          >
            <option value={1}>기안자 (User 1)</option>
            <option value={2}>부서장 (User 2)</option>
            <option value={3}>품질팀장 (User 3)</option>
          </select>
        </div>
        <span style={{ fontSize: '12px', color: '#64748b' }}>* 회수(Recall) 테스트 시 기안자 ID 일치 여부 판정용</span>
      </div>

      {/* 🔍 결재 문서 검색 필터 패널 */}
      <form onSubmit={handleSearch} style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1.2fr', gap: '16px', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>🏷️ 문서 제목</label>
            <input 
              type="text"
              value={searchTitle}
              onChange={(e) => setSearchTitle(e.target.value)}
              placeholder="제목 검색..."
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>🚥 결재 상태</label>
            <select
              value={searchStatus}
              onChange={(e) => setSearchStatus(e.target.value)}
              style={inputStyle}
            >
              <option value="UNAPPROVED">미결재 (결재중/반려/취소)</option>
              <option value="ALL">전체</option>
              <option value="DRAFT">임시저장</option>
              <option value="UNDER_REVIEW">결재중</option>
              <option value="APPROVED">결재완료</option>
              <option value="REJECTED">반려</option>
              <option value="CANCELLED">회수/취소</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>📅 등록일 (From-To)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input 
                type="date"
                value={searchFromDate}
                onChange={(e) => setSearchFromDate(e.target.value)}
                style={{ ...inputStyle, padding: '8px 12px', fontSize: '13.5px', flex: 1 }}
              />
              <span style={{ color: '#94a3b8' }}>~</span>
              <input 
                type="date"
                value={searchToDate}
                onChange={(e) => setSearchToDate(e.target.value)}
                style={{ ...inputStyle, padding: '8px 12px', fontSize: '13.5px', flex: 1 }}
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

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.2fr 0.8fr', gap: '24px' }}>
        
        {/* 좌측: 결재 진행 문서 목록 */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1e293b', marginBottom: '12px' }}>결재 진행 문서 관리 대장</h3>
          <div style={{ overflowX: 'auto' }}>
            {(() => {
              const ROW_HEIGHT = 52;
              const VISIBLE_COUNT = 5;
              const CONTAINER_HEIGHT = ROW_HEIGHT * VISIBLE_COUNT; // 260px (정확히 5개 행 노출)
              const BUFFER = 3;

              const totalCount = filteredList.length;
              const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - BUFFER);
              const endIndex = Math.min(totalCount, Math.ceil((scrollTop + CONTAINER_HEIGHT) / ROW_HEIGHT) + BUFFER);

              const visibleDocs = filteredList.slice(startIndex, endIndex);
              const paddingTop = startIndex * ROW_HEIGHT;
              const paddingBottom = Math.max(0, (totalCount - endIndex) * ROW_HEIGHT);

              return (
                <div 
                  onScroll={handleScroll}
                  style={{ height: `${CONTAINER_HEIGHT}px`, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px', backgroundColor: '#ffffff' }}
                >
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 10 }}>
                        <th style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: '#475569', backgroundColor: '#f8fafc' }}>문서/도면번호</th>
                        <th style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: '#475569', backgroundColor: '#f8fafc' }}>제목</th>
                        <th style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: '#475569', backgroundColor: '#f8fafc' }}>결재상태</th>
                        <th style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: '#475569', backgroundColor: '#f8fafc' }}>등록일</th>
                        <th style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: '#475569', backgroundColor: '#f8fafc' }}>버전</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paddingTop > 0 && <tr style={{ height: `${paddingTop}px` }}><td colSpan={5} style={{ padding: 0 }} /></tr>}

                      {visibleDocs.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                            결재가 기안된 문서가 대장에 없습니다.
                          </td>
                        </tr>
                      ) : (
                        visibleDocs.map(doc => (
                          <tr 
                            key={doc.documentId}
                            onClick={() => handleSelectDoc(doc)}
                            style={{ 
                              height: `${ROW_HEIGHT}px`,
                              borderBottom: '1px solid #f1f5f9', 
                              cursor: 'pointer',
                              backgroundColor: selectedDoc?.documentId === doc.documentId ? '#eff6ff' : '#ffffff',
                              borderLeft: selectedDoc?.documentId === doc.documentId ? '4px solid #2563eb' : '4px solid transparent',
                              transition: 'all 0.2s ease',
                              boxSizing: 'border-box'
                            }}
                          >
                            <td style={{ padding: '12px 16px', fontWeight: 600, color: '#0f172a' }}>{doc.docNumber}</td>
                            <td style={{ padding: '12px 16px', color: '#334155' }}>{doc.title}</td>
                            <td style={{ padding: '12px 16px' }}>
                              <span style={statusBadgeStyle(doc.approvalStatus)}>{getApprovalStatusKo(doc.approvalStatus)}</span>
                            </td>
                            <td style={{ padding: '12px 16px', color: '#475569', fontSize: '13px' }}>
                              {doc.createdAt ? doc.createdAt.substring(0, 10) : '-'}
                            </td>
                            <td style={{ padding: '12px 16px', color: '#64748b' }}>V{doc.version}</td>
                          </tr>
                        ))
                      )}

                      {paddingBottom > 0 && <tr style={{ height: `${paddingBottom}px` }}><td colSpan={5} style={{ padding: 0 }} /></tr>}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>

        {/* 우측: 결재선 상세 다이어그램 & 기안 회수 */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1e293b', marginBottom: '12px' }}>결재선 흐름 모니터링</h3>
          {selectedDoc ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* 결재선 타임라인 다이어그램 */}
              <div style={{ padding: '20px', border: '1px solid #e2e8f0', borderRadius: '12px', backgroundColor: '#ffffff' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginBottom: '16px' }}>📋 결재 라인 배지 정보</h4>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', position: 'relative' }}>
                  {approvalLines.length === 0 ? (
                    <div style={{ fontSize: '13px', color: '#64748b', textAlign: 'center', padding: '16px 0', border: '1px dashed #e2e8f0', borderRadius: '8px', backgroundColor: '#fafafa' }}>
                      ⚠️ 본 도면은 전자결재 지정 없이 즉시 승인(또는 과거 등록)되어 결재 세부 노드가 존재하지 않습니다.
                    </div>
                  ) : (
                    approvalLines.map((line, index) => (
                    <div key={line.approvalLineId} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <div style={{ 
                          width: '24px', 
                          height: '24px', 
                          borderRadius: '50%', 
                          backgroundColor: line.stepStatus === 'APPROVED' ? '#10b981' : '#e2e8f0', 
                          color: line.stepStatus === 'APPROVED' ? '#ffffff' : '#64748b',
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center',
                          fontSize: '12px',
                          fontWeight: 600
                        }}>
                          {line.stepSequence}
                        </div>
                        {index < approvalLines.length - 1 && (
                          <div style={{ width: '2px', height: '30px', backgroundColor: '#e2e8f0', margin: '4px 0' }} />
                        )}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>심사자: User {line.approverId}</span>
                          <span style={statusBadgeStyle(line.stepStatus)}>{line.stepStatus}</span>
                        </div>
                        {line.comment && (
                          <div style={{ fontSize: '12px', color: '#64748b', backgroundColor: '#f8fafc', padding: '6px 10px', borderRadius: '6px', marginTop: '4px' }}>
                            💬 {line.comment}
                          </div>
                        )}
                        {line.approvedAt && (
                          <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>결재일: {new Date(line.approvedAt).toLocaleString()}</div>
                        )}
                      </div>
                    </div>
                    ))
                  )}
                </div>
              </div>

              {/* 회수 통제 패널 */}
              {canBeRecalled() && (
                <div style={{ padding: '20px', border: '1px solid #fee2e2', borderRadius: '12px', backgroundColor: '#fff5f5' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#991b1b', marginBottom: '8px' }}>⚠️ 기안 수동 회수 (Recall)</h4>
                  <p style={{ fontSize: '12px', color: '#991b1b', marginBottom: '12px' }}>
                    1차 심사가 실행되지 않아 조건부 회수가 가능합니다. 회수 시 기안서는 DRAFT 상태로 반환됩니다.
                  </p>
                  <div style={{ marginBottom: '10px' }}>
                    <input 
                      type="text" 
                      value={recallReason} 
                      onChange={(e) => setRecallReason(e.target.value)} 
                      placeholder="회수 사유를 반드시 입력하세요."
                      style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #fecaca', fontSize: '13px', width: '100%' }}
                    />
                  </div>
                  <button 
                    onClick={handleRecall}
                    disabled={isProcessing}
                    style={{ 
                      width: '100%', 
                      padding: '10px', 
                      backgroundColor: '#ef4444', 
                      color: '#ffffff', 
                      border: 'none', 
                      borderRadius: '8px', 
                      cursor: 'pointer',
                      fontWeight: 600,
                      opacity: isProcessing ? 0.6 : 1
                    }}
                  >
                    기안 회수 및 감사기록 아카이빙
                  </button>
                </div>
              )}

              {msg && (
                <div style={{ 
                  padding: '10px', 
                  borderRadius: '6px', 
                  fontSize: '13px', 
                  backgroundColor: '#f0fdf4',
                  color: '#16a34a'
                }}>
                  {msg}
                </div>
              )}

            </div>
          ) : (
            <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', border: '1px dashed #cbd5e1', borderRadius: '10px' }}>
              왼쪽 목록에서 결재 추적할 대상을 선택하십시오.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
