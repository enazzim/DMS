import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { deleteDocumentApi, restoreDocumentApi } from '../api/documentApi';
import type { DocumentResponse } from '../api/documentApi';

interface GeneralDocListViewProps {
  onEditDocument?: (documentId: number) => void;
}

export const GeneralDocListView: React.FC<GeneralDocListViewProps> = ({ onEditDocument }) => {
  const [activeTab, setActiveTab] = useState<'ACTIVE' | 'TRASH'>('ACTIVE');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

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
  const [searchStatus, setSearchStatus] = useState<string>('ALL');
  const [searchFromDate, setSearchFromDate] = useState<string>(getOneMonthAgo());
  const [searchToDate, setSearchToDate] = useState<string>(getToday());

  // 적용된 필터 상태
  const [appliedFilter, setAppliedFilter] = useState({
    docNumber: '',
    title: '',
    status: 'ALL',
    fromDate: getOneMonthAgo(),
    toDate: getToday()
  });

  // 📜 가상 스크롤 상태
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setScrollTop(0); // 검색 시 스크롤 최상단 리셋
    setAppliedFilter({
      docNumber: searchDocNumber,
      title: searchTitle,
      status: searchStatus,
      fromDate: searchFromDate,
      toDate: searchToDate
    });
  };

  const handleResetSearch = () => {
    const initialFilter = {
      docNumber: '',
      title: '',
      status: 'ALL',
      fromDate: getOneMonthAgo(),
      toDate: getToday()
    };
    setSearchDocNumber('');
    setSearchTitle('');
    setSearchStatus('ALL');
    setSearchFromDate(getOneMonthAgo());
    setSearchToDate(getToday());
    setScrollTop(0);
    setAppliedFilter(initialFilter);
  };

  // 일반 문서 목록
  const [documents, setDocuments] = useState<DocumentResponse[]>([]);
  // 일반 문서 휴지통 목록
  const [trashDocuments, setTrashDocuments] = useState<DocumentResponse[]>([]);

  // 🔍 기안 본문 조회용 모달 상세 선택 상태
  const [selectedDocForDetail, setSelectedDocForDetail] = useState<DocumentResponse | null>(null);

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/api/v1/documents');
      const docs = response.data?.data || response.data || [];
      if (Array.isArray(docs)) {
        // partName과 partNumber가 모두 null이거나 비어있는 순수 일반 문서만 추출
        const generalDocs = docs.filter((d: any) => 
          (d.partName === null || d.partName === '') && 
          (d.partNumber === null || d.partNumber === '')
        );
        
        const actives = generalDocs.filter((d: any) => !d.isDeleted);
        const trashes = generalDocs.filter((d: any) => d.isDeleted);
        
        setDocuments(actives);
        setTrashDocuments(trashes);
      }
    } catch (e) {
      console.log('일반 문서 대장 수신 실패 (Fallback 활성화)');
      // 기본 모의 데이터 설정
      const mockActives: DocumentResponse[] = [
        {
          documentId: 101,
          docNumber: 'REPORT-2026-Q2-01',
          title: '2026년 2분기 공정 품질 실태 보고서',
          docType: 'INTERNAL',
          approvalStatus: 'UNDER_REVIEW',
          lifecycleStatus: 'DRAFT',
          fileStatus: 'STAGED',
          version: 1,
          fileName: 'REPORT_Q2_01.pdf',
          authorId: 1,
          description: `[기안 목적]
- 사내 업무 개선 및 공정 지침 공유를 위한 기안입니다.

[상세 기안 내용]
1. 안건명: 2분기 공정 품질 실태 보고
2. 관련 부서: 품질관리팀, 생산기술팀
3. 구체적 논의/지시 사항:
   - 설비 라인 A 구역 전선 하네스 커넥터 탈착 이탈 방지 클립 적용성 검토
   - 작업자 표준 가이드 개정 (오가공 에러율 0.05% 이하 통제)
4. 추진 일정: 2026년 7월 말 완료 예정
5. 기대 효과: 조립성 결함 45% 사전 방지`,
          createdAt: '2026-07-25T05:00:00Z',
          updatedAt: '2026-07-25T05:00:00Z'
        },
        {
          documentId: 102,
          docNumber: 'SPEC-SM-HEADER-12P',
          title: '12핀 헤더 커넥터 공급사 스펙 도면 사양서',
          docType: 'EXTERNAL',
          approvalStatus: 'APPROVED',
          lifecycleStatus: 'ACTIVE',
          fileStatus: 'CONFIRMED',
          version: 1,
          fileName: 'SPEC_HEADER_12P.pdf',
          authorId: 2,
          description: `[외부 수신 문서 개요]
- 바이어(현대차) 부품 스펙 확정 문서 사양 공유를 위한 사외 등록 건입니다.

[문서 접수 상세]
1. 발신 기관 / 업체명: 현대자동차 하네스 부품인증사업부
2. 접수 일시: 2026년 7월 24일
3. 외부 문서명 / 관리번호: Spec-Connector-12P-Rev3
4. 주요 핵심 내용 요약:
   - 12핀 헤더 커넥터 삽입력 규격 30% 강화 및 고온 내구성(120도 이상) 패스 완료
5. 사내 영향도 및 조치 사항: 
   - 부품 설계팀 설계 반영 및 BOM 자재 규격 코드 업데이트`,
          createdAt: '2026-07-24T03:30:00Z',
          updatedAt: '2026-07-24T03:30:00Z'
        }
      ];
      setDocuments(mockActives);
      setTrashDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  const handleDelete = async (docId: number) => {
    if (!window.confirm(`문서 ID #${docId}를 삭제 보관함(휴지통)으로 이동하시겠습니까?`)) return;
    try {
      await deleteDocumentApi(docId);
      setMsg('✅ 문서를 정상적으로 휴지통으로 이동했습니다.');
      fetchDocs();
    } catch (err: any) {
      setMsg(`❌ 삭제 실패: ${err.message}`);
    }
  };

  const handleRestore = async (docId: number) => {
    try {
      await restoreDocumentApi(docId);
      setMsg('✅ 문서를 성공적으로 복원했습니다.');
      fetchDocs();
    } catch (err: any) {
      setMsg(`❌ 복원 실패: ${err.message}`);
    }
  };

  const handlePermanentDelete = async (docId: number, docNumber: string) => {
    const cleanDocNum = docNumber.includes('_DELETED_') 
      ? docNumber.substring(0, docNumber.indexOf('_DELETED_'))
      : docNumber;
    if (!window.confirm(`[경고] 문서 번호 [${cleanDocNum}]를 데이터베이스에서 영구 삭제하시겠습니까?\n이 작업은 되돌릴 수 없으며 첨부 데이터가 완전히 소멸됩니다.`)) return;
    try {
      await deleteDocumentApi(docId);
      setMsg('✅ 문서를 최종적으로 데이터베이스에서 영구 폐기하였습니다.');
      fetchDocs();
    } catch (err: any) {
      setMsg(`❌ 영구 삭제 실패: ${err.message}`);
    }
  };

  const handleDownloadFile = async (docId: number, fileName: string) => {
    try {
      const response = await axios.get(`/api/v1/documents/${docId}/file`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName || `doc_${docId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch (err) {
      alert('파일 다운로드 실패: 물리 저장소에 실제 파일이 존재하지 않거나 권한이 없습니다.');
    }
  };

  const activeList = documents.filter(doc => {
    if (appliedFilter.docNumber && !doc.docNumber.toLowerCase().includes(appliedFilter.docNumber.toLowerCase())) {
      return false;
    }
    if (appliedFilter.title && !doc.title.toLowerCase().includes(appliedFilter.title.toLowerCase())) {
      return false;
    }
    if (appliedFilter.status !== 'ALL' && doc.approvalStatus !== appliedFilter.status) {
      return false;
    }
    if (doc.createdAt) {
      const createdDateStr = doc.createdAt.substring(0, 10);
      if (appliedFilter.fromDate && createdDateStr < appliedFilter.fromDate) return false;
      if (appliedFilter.toDate && createdDateStr > appliedFilter.toDate) return false;
    }
    return true;
  });

  const trashList = trashDocuments.filter(doc => {
    if (appliedFilter.docNumber && !doc.docNumber.toLowerCase().includes(appliedFilter.docNumber.toLowerCase())) {
      return false;
    }
    if (appliedFilter.title && !doc.title.toLowerCase().includes(appliedFilter.title.toLowerCase())) {
      return false;
    }
    if (appliedFilter.status !== 'ALL' && doc.approvalStatus !== appliedFilter.status) {
      return false;
    }
    if (doc.createdAt) {
      const createdDateStr = doc.createdAt.substring(0, 10);
      if (appliedFilter.fromDate && createdDateStr < appliedFilter.fromDate) return false;
      if (appliedFilter.toDate && createdDateStr > appliedFilter.toDate) return false;
    }
    return true;
  });

  const badgeStyle = (bgColor: string, color: string): React.CSSProperties => ({
    backgroundColor: bgColor,
    color: color,
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '700',
    display: 'inline-block'
  });

  const statusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT': return <span style={badgeStyle('#e2e8f0', '#475569')}>초안 (DRAFT)</span>;
      case 'UNDER_REVIEW': return <span style={badgeStyle('#fef3c7', '#b45309')}>심사중 (REVIEW)</span>;
      case 'APPROVED': return <span style={badgeStyle('#dcfce7', '#15803d')}>승인완료 (APPROVED)</span>;
      case 'REJECTED': return <span style={badgeStyle('#fee2e2', '#991b1b')}>반려 (REJECTED)</span>;
      case 'CANCELLED': return <span style={badgeStyle('#f1f5f9', '#64748b')}>취소됨 (CANCELLED)</span>;
      default: return <span style={badgeStyle('#f1f5f9', '#64748b')}>{status}</span>;
    }
  };

  const lifecycleBadge = (status: string) => {
    switch (status) {
      case 'DRAFT': return <span style={badgeStyle('#f3e8ff', '#6b21a8')}>작성 대기</span>;
      case 'ACTIVE': return <span style={badgeStyle('#dcfce7', '#15803d')}>현장 배포 ACTIVE</span>;
      case 'SUPERSEDED': return <span style={badgeStyle('#fee2e2', '#991b1b')}>대체됨 (SUPERSEDED)</span>;
      case 'DEPRECATED': return <span style={badgeStyle('#f1f5f9', '#64748b')}>폐기 (DEPRECATED)</span>;
      default: return <span style={badgeStyle('#f1f5f9', '#64748b')}>{status}</span>;
    }
  };

  const actionButtonStyle = (bgColor: string): React.CSSProperties => ({
    backgroundColor: bgColor,
    color: '#ffffff',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '700',
    cursor: 'pointer',
    marginRight: '6px',
    transition: 'all 0.15s ease'
  });

  return (
    <div style={{ width: '100%' }}>
      {msg && (
        <div style={{ padding: '12px 16px', borderRadius: '8px', backgroundColor: msg.startsWith('❌') ? '#fef2f2' : '#f0fdf4', border: `1px solid ${msg.startsWith('❌') ? '#fecaca' : '#bbf7d0'}`, color: msg.startsWith('❌') ? '#991b1b' : '#166534', fontSize: '13.5px', fontWeight: '600', marginBottom: '20px' }}>
          {msg}
        </div>
      )}

      {/* 탭 구조 */}
      <div style={{ display: 'flex', borderBottom: '1px solid #cbd5e1', marginBottom: '20px', gap: '8px' }}>
        <button
          type="button"
          onClick={() => {
            setActiveTab('ACTIVE');
            setScrollTop(0);
          }}
          style={{
            padding: '10px 20px',
            border: 'none',
            backgroundColor: activeTab === 'ACTIVE' ? '#eff6ff' : 'transparent',
            color: activeTab === 'ACTIVE' ? '#2563eb' : '#64748b',
            borderBottom: activeTab === 'ACTIVE' ? '2px solid #2563eb' : 'none',
            fontSize: '14.5px',
            fontWeight: '700',
            cursor: 'pointer'
          }}
        >
          📂 정상 일반 문서 ({documents.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('TRASH');
            setScrollTop(0);
          }}
          style={{
            padding: '10px 20px',
            border: 'none',
            backgroundColor: activeTab === 'TRASH' ? '#fef2f2' : 'transparent',
            color: activeTab === 'TRASH' ? '#991b1b' : '#64748b',
            borderBottom: activeTab === 'TRASH' ? '2px solid #991b1b' : 'none',
            fontSize: '14.5px',
            fontWeight: '700',
            cursor: 'pointer'
          }}
        >
          🗑️ 삭제 보관함 ({trashDocuments.length})
        </button>
      </div>

      <form onSubmit={handleSearch} style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', marginBottom: '20px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr 1.2fr', gap: '16px', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>📄 문서 번호</label>
            <input 
              type="text"
              value={searchDocNumber}
              onChange={(e) => setSearchDocNumber(e.target.value)}
              placeholder="번호 검색..."
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>🏷️ 문서 제목</label>
            <input 
              type="text"
              value={searchTitle}
              onChange={(e) => setSearchTitle(e.target.value)}
              placeholder="제목 검색..."
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>🚥 결재 상태</label>
            <select
              value={searchStatus}
              onChange={(e) => setSearchStatus(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', outline: 'none', boxSizing: 'border-box', height: '38px', cursor: 'pointer' }}
            >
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

      {/* 📜 가상 스크롤 테이블 대장 */}
      {(() => {
        const ROW_HEIGHT = 58; // 패딩 및 보더 포함 실제 행 높이
        const VISIBLE_COUNT = 10;
        const CONTAINER_HEIGHT = ROW_HEIGHT * VISIBLE_COUNT; // 580px (정확히 10개 행이 보임)
        const BUFFER = 3;

        const currentList = activeTab === 'ACTIVE' ? activeList : trashList;
        const totalCount = currentList.length;
        const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - BUFFER);
        const endIndex = Math.min(totalCount, Math.ceil((scrollTop + CONTAINER_HEIGHT) / ROW_HEIGHT) + BUFFER);
        
        const visibleList = currentList.slice(startIndex, endIndex);
        const paddingTop = startIndex * ROW_HEIGHT;
        const paddingBottom = Math.max(0, (totalCount - endIndex) * ROW_HEIGHT);

        return (
          <div 
            onScroll={handleScroll}
            style={{ height: `${CONTAINER_HEIGHT}px`, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px', backgroundColor: '#ffffff', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', color: '#334155', borderBottom: '1px solid #cbd5e1', textAlign: 'left', fontWeight: '700', position: 'sticky', top: 0, zIndex: 10 }}>
                  <th style={{ padding: '12px' }}>문서 ID</th>
                  <th style={{ padding: '12px' }}>문서 번호</th>
                  <th style={{ padding: '12px' }}>문서 제목</th>
                  <th style={{ padding: '12px' }}>등록일</th>
                  <th style={{ padding: '12px' }}>수신 구분</th>
                  <th style={{ padding: '12px' }}>결재 상태</th>
                  <th style={{ padding: '12px' }}>라이프사이클</th>
                  <th style={{ padding: '12px' }}>첨부 파일</th>
                  <th style={{ padding: '12px', textAlign: 'center' }}>조치</th>
                </tr>
              </thead>
              <tbody>
                {paddingTop > 0 && <tr style={{ height: `${paddingTop}px` }}><td colSpan={9} style={{ padding: 0 }} /></tr>}
                
                {visibleList.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                      조건에 일치하는 일반 문서가 존재하지 않습니다.
                    </td>
                  </tr>
                ) : (
                  visibleList.map((doc) => (
                    <tr
                      key={doc.documentId}
                      onClick={() => setSelectedDocForDetail(doc)}
                      style={{ height: `${ROW_HEIGHT}px`, borderBottom: '1px solid #e2e8f0', transition: 'background-color 0.15s ease', cursor: 'pointer', boxSizing: 'border-box' }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#ffffff')}
                    >
                      <td style={{ padding: '12px', fontWeight: '700', color: '#64748b' }}>#{doc.documentId}</td>
                      <td style={{ padding: '12px', fontWeight: '700', color: '#2563eb' }}>{doc.docNumber}</td>
                      <td style={{ padding: '12px', fontWeight: '600', color: '#0f172a' }}>{doc.title}</td>
                      <td style={{ padding: '12px', color: '#475569', fontSize: '13px' }}>
                        {doc.createdAt ? doc.createdAt.substring(0, 10) : '-'}
                      </td>
                      <td style={{ padding: '12px' }}>
                        {doc.docType === 'INTERNAL' ? (
                          <span style={{ fontSize: '12.5px', color: '#475569', fontWeight: '600' }}>사내기안</span>
                        ) : (
                          <span style={{ fontSize: '12.5px', color: '#0f766e', fontWeight: '600' }}>바이어접수</span>
                        )}
                      </td>
                      <td style={{ padding: '12px' }}>{statusBadge(doc.approvalStatus)}</td>
                      <td style={{ padding: '12px' }}>{lifecycleBadge(doc.lifecycleStatus)}</td>
                      <td style={{ padding: '12px' }}>
                        {doc.fileName ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                            {doc.fileName.split(';').filter(Boolean).map((name, i) => (
                              <button
                                key={i}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDownloadFile(doc.documentId, name);
                                }}
                                style={{
                                  backgroundColor: 'transparent',
                                  border: 'none',
                                  color: '#2563eb',
                                  fontWeight: '600',
                                  cursor: 'pointer',
                                  textDecoration: 'underline',
                                  padding: 0,
                                  fontSize: '13px',
                                  textAlign: 'left'
                                }}
                              >
                                💾 {name}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '13.5px', fontStyle: 'italic' }}>첨부파일 없음</span>
                        )}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                        {activeTab === 'ACTIVE' ? (
                          <>
                            <button
                              onClick={() => setSelectedDocForDetail(doc)}
                              style={actionButtonStyle('#6366f1')}
                            >
                              🔍 본문
                            </button>
                            {onEditDocument && (doc.approvalStatus === 'DRAFT' || doc.approvalStatus === 'REJECTED') && (
                              <button
                                onClick={() => onEditDocument(doc.documentId)}
                                style={actionButtonStyle('#059669')}
                              >
                                ✏️ 수정
                              </button>
                            )}
                            {(doc.approvalStatus === 'DRAFT' || doc.approvalStatus === 'REJECTED') && (
                              <button
                                onClick={() => handleDelete(doc.documentId)}
                                style={actionButtonStyle('#ef4444')}
                              >
                                🗑️ 삭제
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => handleRestore(doc.documentId)}
                              style={actionButtonStyle('#3b82f6')}
                            >
                              🔄 복원
                            </button>
                            <button
                              onClick={() => handlePermanentDelete(doc.documentId, doc.docNumber)}
                              style={actionButtonStyle('#dc2626')}
                            >
                              🗑️ 영구삭제
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
                
                {paddingBottom > 0 && <tr style={{ height: `${paddingBottom}px` }}><td colSpan={9} style={{ padding: 0 }} /></tr>}
              </tbody>
            </table>
          </div>
        );
      })()}

      {/* 🔍 일반 문서 기안 본문 상세 모달창 */}
      {selectedDocForDetail && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            width: '600px',
            maxHeight: '80vh',
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            border: '1px solid #e2e8f0'
          }}>
            {/* 모달 헤더 */}
            <div style={{
              padding: '16px 24px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#f8fafc'
            }}>
              <div>
                <span style={{ fontSize: '11px', backgroundColor: '#eff6ff', color: '#1e40af', padding: '2px 8px', borderRadius: '8px', fontWeight: '700', marginRight: '8px' }}>
                  {selectedDocForDetail.docType}
                </span>
                <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748b' }}>
                  #{selectedDocForDetail.documentId}
                </span>
                <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: '4px 0 0 0' }}>
                  {selectedDocForDetail.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedDocForDetail(null)}
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  fontSize: '20px',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  fontWeight: 'bold'
                }}
              >
                ×
              </button>
            </div>

            {/* 모달 바디 (내용) */}
            <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px', fontSize: '13px' }}>
                <div>
                  <span style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>📄 문서 번호</span>
                  <span style={{ fontWeight: '700', color: '#0f172a' }}>{selectedDocForDetail.docNumber}</span>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>📅 등록 일시</span>
                  <span style={{ color: '#0f172a' }}>{new Date(selectedDocForDetail.createdAt).toLocaleString()}</span>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>⚖️ 결재 상태</span>
                  <div>{statusBadge(selectedDocForDetail.approvalStatus)}</div>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>🔄 라이프사이클</span>
                  <div>{lifecycleBadge(selectedDocForDetail.lifecycleStatus)}</div>
                </div>
              </div>

              {/* 기안문 상세 서식 */}
              <div style={{ marginBottom: '20px' }}>
                <span style={{ color: '#64748b', fontSize: '13px', display: 'block', marginBottom: '6px', fontWeight: '600' }}>📝 기안 품의 상세 내용</span>
                <div style={{
                  padding: '16px',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  fontSize: '13.5px',
                  lineHeight: '1.6',
                  color: '#334155',
                  maxHeight: '260px',
                  overflowY: 'auto'
                }}>
                  {selectedDocForDetail.description ? (
                    <pre style={{
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                      fontFamily: 'monospace',
                      margin: 0
                    }}>
                      {selectedDocForDetail.description}
                    </pre>
                  ) : (
                    <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>기안 상세 본문이 비어있습니다.</span>
                  )}
                </div>
              </div>

              {/* 파일 다운로드 링크 */}
              <div>
                <span style={{ color: '#64748b', fontSize: '13px', display: 'block', marginBottom: '6px', fontWeight: '600' }}>📁 첨부 증적 자료</span>
                {selectedDocForDetail.fileName ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {selectedDocForDetail.fileName.split(';').filter(Boolean).map((name, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', backgroundColor: '#ffffff' }}>
                        <span style={{ fontSize: '20px' }}>💾</span>
                        <span style={{ fontSize: '13px', color: '#0f172a', fontWeight: '600', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {name}
                        </span>
                        <button
                          onClick={() => handleDownloadFile(selectedDocForDetail.documentId, name)}
                          style={{
                            backgroundColor: '#2563eb',
                            color: '#ffffff',
                            border: 'none',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: '700',
                            cursor: 'pointer'
                          }}
                        >
                          다운로드
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: '#f8fafc', color: '#94a3b8', fontSize: '13px', fontStyle: 'italic', textAlign: 'center' }}>
                    등록된 첨부파일이 없습니다.
                  </div>
                )}
              </div>
            </div>

            {/* 모달 푸터 */}
            <div style={{
              padding: '12px 24px',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              display: 'flex',
              justifyContent: 'flex-end'
            }}>
              <button
                onClick={() => setSelectedDocForDetail(null)}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#64748b',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
