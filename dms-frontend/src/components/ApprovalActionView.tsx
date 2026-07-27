import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { getMyPendingApprovalsApi, processApprovalApi, delegateApprovalLineApi, type ApprovalLineResponse } from '../api/approvalApi';
import { getDocumentApi, type DocumentResponse } from '../api/documentApi';

export function ApprovalActionView() {
  const [pendingLines, setPendingLines] = useState<ApprovalLineResponse[]>([]);
  const [selectedLine, setSelectedLine] = useState<ApprovalLineResponse | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<DocumentResponse | null>(null);
  
  // 시뮬레이션 사용자 세션 ID
  const [currentUserId, setCurrentUserId] = useState<number>(2); // 2: 부서장 기본

  // 승인/반려 코멘트
  const [comment, setComment] = useState<string>('');

  // 대결 위임 지정 상태
  const [delegateUserId, setDelegateUserId] = useState<string>('4'); // 4: 대결지정인
  const [delegateStartDate, setDelegateStartDate] = useState<string>('');
  const [delegateEndDate, setDelegateEndDate] = useState<string>('');

  const [msg, setMsg] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  const loadPendingLines = async () => {
    try {
      const data = await getMyPendingApprovalsApi(currentUserId.toString());
      setPendingLines(data);
      setSelectedLine(null);
      setMsg('');
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadPendingLines();
  }, [currentUserId]);

  useEffect(() => {
    if (selectedLine) {
      getDocumentApi(selectedLine.documentId)
        .then(data => setSelectedDoc(data))
        .catch(e => console.error(e));
    } else {
      setSelectedDoc(null);
    }
  }, [selectedLine]);

  const handleAction = async (isApproved: boolean) => {
    if (!selectedLine) return;
    if (!isApproved && (!comment || comment.trim() === '')) {
      alert("반려 시에는 반려 의견(사유)을 반드시 입력해야 합니다.");
      return;
    }

    setIsProcessing(true);
    setMsg('');
    try {
      await processApprovalApi(selectedLine.approvalLineId, {
        approverId: currentUserId,
        isApproved: isApproved,
        comment: comment
      });
      setMsg(isApproved ? "✅ 결재 승인이 처리되었습니다." : "❌ 결재 반려가 처리되었습니다.");
      setComment('');
      loadPendingLines();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.message;
      setMsg(`⚠️ 실패: ${errMsg}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDelegate = async () => {
    if (!selectedLine) return;
    if (!delegateUserId || !delegateStartDate || !delegateEndDate) {
      alert("대결자 ID 및 시작/종료 일시를 모두 기입하십시오.");
      return;
    }

    setIsProcessing(true);
    setMsg('');
    try {
      // 로컬 타임을 ISO 8601 스펙으로 변환 전송
      const startIso = new Date(delegateStartDate).toISOString();
      const endIso = new Date(delegateEndDate).toISOString();

      await delegateApprovalLineApi(selectedLine.approvalLineId, {
        delegateUserId,
        delegateStartDate: startIso,
        delegateEndDate: endIso
      });
      setMsg("✅ 대결 위임 지정 처리가 성공했습니다.");
      loadPendingLines();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.message;
      setMsg(`⚠️ 위임 실패: ${errMsg}`);
    } finally {
      setIsProcessing(false);
    }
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
    padding: '8px 12px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    fontSize: '13px',
    width: '100%'
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 사용자 세션 스위칭 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f1f5f9', padding: '12px 20px', borderRadius: '10px' }}>
        <div>
          <span style={{ fontSize: '14px', fontWeight: 600, color: '#475569', marginRight: '10px' }}>👤 현재 로그인 세션 시뮬레이션:</span>
          <select 
            value={currentUserId} 
            onChange={(e) => setCurrentUserId(parseInt(e.target.value))}
            style={selectBoxStyle}
          >
            <option value={1}>기안자 (User 1)</option>
            <option value={2}>부서장 (User 2)</option>
            <option value={3}>품질팀장 (User 3)</option>
            <option value={4}>대결지정인 (User 4)</option>
            <option value={5}>공장장 (User 5)</option>
          </select>
        </div>
        <span style={{ fontSize: '12px', color: '#64748b' }}>* 대결 위임 기간(Grace Period) 및 대결 결재 시뮬레이션에 유용합니다.</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        
        {/* 좌측: 내 결재 대기 큐 */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1e293b', marginBottom: '12px' }}>나에게 인입된 결재 심사 대기함</h3>
          {pendingLines.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', border: '1px dashed #cbd5e1', borderRadius: '10px' }}>
              현재 승인 대기 중인 결재 문서가 존재하지 않습니다.
            </div>
          ) : (
            pendingLines.map(line => (
              <div 
                key={line.approvalLineId}
                onClick={() => { setSelectedLine(line); setMsg(''); }}
                style={{
                  padding: '16px',
                  borderRadius: '10px',
                  border: selectedLine?.approvalLineId === line.approvalLineId ? '2px solid #10b981' : '1px solid #e2e8f0',
                  backgroundColor: selectedLine?.approvalLineId === line.approvalLineId ? '#f0fdf4' : '#ffffff',
                  cursor: 'pointer',
                  marginBottom: '12px',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>문서 ID: {line.documentId}</span>
                  <span style={{ 
                    fontSize: '11px', 
                    padding: '3px 8px', 
                    borderRadius: '20px', 
                    fontWeight: 600,
                    backgroundColor: '#fef3c7',
                    color: '#d97706'
                  }}>
                    {line.stepSequence}차 대기
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>결재선 소유자: User {line.approverId}</div>
              </div>
            ))
          )}
        </div>

        {/* 우측: 결재 액션 및 대결 지정 */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1e293b', marginBottom: '12px' }}>결재 심사 & 대결 위임 제어판</h3>
          {selectedLine ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* 섹션 0: 대상 문서 메타데이터 요약 */}
              {selectedDoc && (() => {
                const isDrawing = selectedDoc.partName !== null && selectedDoc.partName !== undefined && selectedDoc.partName !== '';
                
                // 파일 다운로드 핸들러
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
                    alert('파일 다운로드 실패: 물리 저장소에 실제 파일이 존재하지 않습니다.');
                  }
                };

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ padding: '16px', border: '1px solid #e2e8f0', borderRadius: '12px', backgroundColor: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>
                          {isDrawing ? '📂 대상 도면 상세 정보' : '📄 대상 일반 기안서 상세 정보'}
                        </span>
                        {isDrawing && (
                          <button 
                            onClick={() => window.open(`/drawing/detail?id=${selectedDoc.documentId}&popup=true`, '_blank')}
                            style={{
                              padding: '6px 12px',
                              backgroundColor: '#3b82f6',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '11px',
                              fontWeight: 600,
                              boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                            }}
                          >
                            🔍 새 탭에서 도면/BOM 내용 전체보기
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px', fontSize: '13px' }}>
                        <div><span style={{ color: '#64748b' }}>{isDrawing ? '도면번호:' : '문서번호:'}</span> <strong style={{ color: '#0f172a' }}>{selectedDoc.docNumber}</strong></div>
                        <div><span style={{ color: '#64748b' }}>{isDrawing ? '도면명:' : '문서명:'}</span> <strong style={{ color: '#0f172a' }}>{selectedDoc.title}</strong></div>
                        <div><span style={{ color: '#64748b' }}>{isDrawing ? '개정버전:' : '버전:'}</span> <strong style={{ color: '#3b82f6' }}>V{selectedDoc.version}</strong></div>
                        <div><span style={{ color: '#64748b' }}>작성자 ID:</span> <strong style={{ color: '#0f172a' }}>User {selectedDoc.authorId}</strong></div>
                        {isDrawing ? (
                          <>
                            <div><span style={{ color: '#64748b' }}>CAD포맷:</span> <strong style={{ color: '#0f172a' }}>{selectedDoc.cadType}</strong></div>
                            <div><span style={{ color: '#64748b' }}>BOM 품목수:</span> <strong style={{ color: '#10b981' }}>{selectedDoc.bomList?.length || 0}개</strong></div>
                          </>
                        ) : (
                          <>
                            <div><span style={{ color: '#64748b' }}>수신 구분:</span> <strong style={{ color: '#0f172a' }}>{selectedDoc.docType}</strong></div>
                            <div>
                              <span style={{ color: '#64748b' }}>첨부 파일:</span>{' '}
                              <button
                                onClick={() => handleDownloadFile(selectedDoc.documentId, selectedDoc.fileName || `${selectedDoc.docNumber}.pdf`)}
                                style={{
                                  backgroundColor: 'transparent',
                                  border: 'none',
                                  color: '#2563eb',
                                  fontWeight: '600',
                                  cursor: 'pointer',
                                  textDecoration: 'underline',
                                  padding: 0,
                                  fontSize: '13px'
                                }}
                              >
                                💾 다운로드
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 일반 문서인 경우 기안서 상세 본문 노출 */}
                    {!isDrawing && (
                      <div style={{ padding: '16px', border: '1px solid #cbd5e1', borderRadius: '12px', backgroundColor: '#ffffff', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>📝 기안서 상세 본문 내용</span>
                        <div style={{
                          padding: '12px',
                          backgroundColor: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                          maxHeight: '160px',
                          overflowY: 'auto',
                          fontSize: '13px',
                          lineHeight: '1.5',
                          color: '#334155'
                        }}>
                          {selectedDoc.description ? (
                            <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontFamily: 'monospace', margin: 0 }}>
                              {selectedDoc.description}
                            </pre>
                          ) : (
                            <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>기안 상세 본문이 비어있습니다.</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 섹션 1: 결재 액션 */}
              <div style={{ padding: '20px', border: '1px solid #e2e8f0', borderRadius: '12px', backgroundColor: '#ffffff' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginBottom: '12px' }}>✍️ 결재 의사결정 기입</h4>
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>승인/반려 의견 (반려 시 필수)</label>
                  <textarea 
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="결재 심사평 또는 반려 사유를 기입하십시오."
                    style={{ ...inputStyle, height: '80px', resize: 'none' } as React.CSSProperties}
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button 
                    onClick={() => handleAction(true)}
                    disabled={isProcessing}
                    style={{ 
                      flex: 1, 
                      padding: '10px', 
                      backgroundColor: '#10b981', 
                      color: '#ffffff', 
                      border: 'none', 
                      borderRadius: '8px', 
                      cursor: 'pointer',
                      fontWeight: 600,
                      opacity: isProcessing ? 0.6 : 1
                    }}
                  >
                    승인 (Approve)
                  </button>
                  <button 
                    onClick={() => handleAction(false)}
                    disabled={isProcessing}
                    style={{ 
                      flex: 1, 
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
                    반려 (Reject)
                  </button>
                </div>
              </div>

              {/* 섹션 2: 대결 지정 */}
              <div style={{ padding: '20px', border: '1px solid #e2e8f0', borderRadius: '12px', backgroundColor: '#ffffff' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginBottom: '12px' }}>⏰ Proxy/Delegate 대결 지정</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>대결 권한 수임인</label>
                    <select
                      value={delegateUserId}
                      onChange={(e) => setDelegateUserId(e.target.value)}
                      style={selectBoxStyle}
                    >
                      <option value="4">대결지정인 (User 4)</option>
                      <option value="5">공장장 (User 5)</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>대결 유효 시작시각</label>
                    <input 
                      type="datetime-local" 
                      value={delegateStartDate}
                      onChange={(e) => setDelegateStartDate(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>대결 유효 종료시각 (5분 유예 정책 적용)</label>
                    <input 
                      type="datetime-local" 
                      value={delegateEndDate}
                      onChange={(e) => setDelegateEndDate(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <button 
                    onClick={handleDelegate}
                    disabled={isProcessing}
                    style={{ 
                      padding: '10px', 
                      backgroundColor: '#6366f1', 
                      color: '#ffffff', 
                      border: 'none', 
                      borderRadius: '8px', 
                      cursor: 'pointer',
                      fontWeight: 600,
                      marginTop: '8px',
                      opacity: isProcessing ? 0.6 : 1
                    }}
                  >
                    대결 위임 지정 승인
                  </button>
                </div>
              </div>

              {msg && (
                <div style={{ 
                  padding: '10px', 
                  borderRadius: '6px', 
                  fontSize: '13px', 
                  backgroundColor: msg.startsWith('✅') ? '#f0fdf4' : '#fef2f2',
                  color: msg.startsWith('✅') ? '#16a34a' : '#dc2626'
                }}>
                  {msg}
                </div>
              )}

            </div>
          ) : (
            <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', border: '1px dashed #cbd5e1', borderRadius: '10px' }}>
              왼쪽에서 처리가 필요한 대기 기안 항목을 선택하십시오.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
