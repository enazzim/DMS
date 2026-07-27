import React, { useState, useEffect } from 'react';
import { getAllDocumentsApi, type DocumentResponse } from '../api/documentApi';
import { submitApprovalApi, type ApproverStepDto } from '../api/approvalApi';

export function ApprovalSubmitView() {
  const [draftDocs, setDraftDocs] = useState<DocumentResponse[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentResponse | null>(null);
  
  // 결재선 단계 설계용 임시 리스트
  const [approverSteps, setApproverSteps] = useState<ApproverStepDto[]>([
    { approverId: 2, stepSequence: 1 },
    { approverId: 3, stepSequence: 2 }
  ]);

  const [currentUserId, setCurrentUserId] = useState<number>(1); // 1: 기안자
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [msg, setMsg] = useState<string>('');

  const loadDraftDocuments = async () => {
    try {
      const docs = await getAllDocumentsApi();
      // 상신 가능한 상태 (DRAFT, REJECTED, CANCELLED) 이고 삭제되지 않았으며, 작성자가 현재 로그인 사용자인 문서 필터링
      const targets = docs.filter(d => 
        !d.isDeleted && 
        (d.authorId === currentUserId || (currentUserId === 1 && !d.authorId)) &&
        (d.approvalStatus === 'DRAFT' || 
         d.approvalStatus === 'REJECTED' || 
         d.approvalStatus === 'CANCELLED')
      );
      setDraftDocs(targets);
      return targets;
    } catch (e) {
      console.error(e);
      return [];
    }
  };

  useEffect(() => {
    loadDraftDocuments().then((targets) => {
      const searchParams = new URLSearchParams(window.location.search);
      const docIdParam = searchParams.get('docId');
      if (docIdParam) {
        const parsedId = parseInt(docIdParam, 10);
        const matched = targets.find(t => t.documentId === parsedId);
        if (matched) {
          setSelectedDoc(matched);
        }
      }
    });
  }, [currentUserId]);

  const handleAddStep = () => {
    const nextSeq = approverSteps.length + 1;
    setApproverSteps([...approverSteps, { approverId: nextSeq + 1, stepSequence: nextSeq }]);
  };

  const handleRemoveStep = (index: number) => {
    const updated = approverSteps.filter((_, i) => i !== index)
      .map((step, idx) => ({ ...step, stepSequence: idx + 1 }));
    setApproverSteps(updated);
  };

  const handleStepApproverChange = (index: number, val: number) => {
    const updated = [...approverSteps];
    updated[index].approverId = val;
    setApproverSteps(updated);
  };

  const handleStepSequenceChange = (index: number, val: number) => {
    const updated = [...approverSteps];
    updated[index].stepSequence = val;
    setApproverSteps(updated);
  };

  const handleSubmit = async () => {
    if (!selectedDoc) return;
    if (approverSteps.length === 0) {
      alert("최소 한 명 이상의 결재자를 지정해야 합니다.");
      return;
    }
    
    setIsSubmitting(true);
    setMsg('');
    try {
      await submitApprovalApi({
        documentId: selectedDoc.documentId,
        submitterId: currentUserId,
        approverSteps: approverSteps
      });
      setMsg("✅ 전자결재 상신이 완료되었습니다.");
      setSelectedDoc(null);
      loadDraftDocuments();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.message;
      setMsg(`❌ 상신 실패: ${errMsg}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 모던 스타일링 가이드 적용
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

  const listCardStyle = (isActive: boolean): React.CSSProperties => ({
    padding: '16px',
    borderRadius: '10px',
    border: isActive ? '2px solid #3b82f6' : '1px solid #e2e8f0',
    backgroundColor: isActive ? '#f8fafc' : '#ffffff',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    marginBottom: '12px',
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 테스트 편의를 위한 사용자 세션 스위칭 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f1f5f9', padding: '12px 20px', borderRadius: '10px' }}>
        <div>
          <span style={{ fontSize: '14px', fontWeight: 600, color: '#475569', marginRight: '10px' }}>👤 현재 시뮬레이션 사용자:</span>
          <select 
            value={currentUserId} 
            onChange={(e) => setCurrentUserId(parseInt(e.target.value))}
            style={selectBoxStyle}
          >
            <option value={1}>기안자 (User 1)</option>
            <option value={2}>부서장 (User 2)</option>
            <option value={3}>품질팀장 (User 3)</option>
            <option value={4}>대결지정인 (User 4)</option>
          </select>
        </div>
        <span style={{ fontSize: '12px', color: '#64748b' }}>* 결재 상신 주체 권한 테스트용</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        
        {/* 좌측: 상신 가능한 도면/문서 목록 */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1e293b', marginBottom: '12px' }}>상신 가능 문서 대장</h3>
          {draftDocs.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', border: '1px dashed #cbd5e1', borderRadius: '10px' }}>
              결재 대기 중인 DRAFT/반려 문서가 없습니다.
            </div>
          ) : (
            draftDocs.map(doc => (
              <div 
                key={doc.documentId}
                onClick={() => { setSelectedDoc(doc); setMsg(''); }}
                style={listCardStyle(selectedDoc?.documentId === doc.documentId)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>{doc.docNumber}</span>
                  <span style={{ 
                    fontSize: '11px', 
                    padding: '3px 8px', 
                    borderRadius: '20px', 
                    fontWeight: 600,
                    backgroundColor: doc.approvalStatus === 'REJECTED' ? '#fee2e2' : '#f1f5f9',
                    color: doc.approvalStatus === 'REJECTED' ? '#ef4444' : '#64748b'
                  }}>
                    {doc.approvalStatus}
                  </span>
                </div>
                <div style={{ fontSize: '14px', color: '#475569' }}>{doc.title}</div>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '6px' }}>버전: V{doc.version} | 작성자 ID: {doc.authorId}</div>
              </div>
            ))
          )}
        </div>

        {/* 우측: 결재선 지정 및 상신 전송 폼 */}
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1e293b', marginBottom: '12px' }}>결재선 단계 구성</h3>
          {selectedDoc ? (
            <div style={{ padding: '20px', border: '1px solid #e2e8f0', borderRadius: '12px', backgroundColor: '#ffffff' }}>
              <div style={{ paddingBottom: '12px', borderBottom: '1px solid #f1f5f9', marginBottom: '16px' }}>
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>선택된 문서</div>
                <div style={{ fontSize: '15px', fontWeight: 600, color: '#0f172a' }}>{selectedDoc.title} ({selectedDoc.docNumber})</div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                {approverSteps.map((step, index) => (
                  <div key={index} style={{ display: 'flex', gap: '10px', alignItems: 'center', padding: '10px', backgroundColor: '#f8fafc', borderRadius: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#475569', minWidth: '40px' }}>{step.stepSequence}차:</span>
                    
                    <select
                      value={step.approverId}
                      onChange={(e) => handleStepApproverChange(index, parseInt(e.target.value))}
                      style={selectBoxStyle}
                    >
                      <option value={2}>부서장 (User 2)</option>
                      <option value={3}>품질팀장 (User 3)</option>
                      <option value={4}>대결지정인 (User 4)</option>
                      <option value={5}>공장장 (User 5)</option>
                    </select>

                    <span style={{ fontSize: '12px', color: '#64748b' }}>순번:</span>
                    <input 
                      type="number" 
                      value={step.stepSequence} 
                      onChange={(e) => handleStepSequenceChange(index, parseInt(e.target.value))}
                      style={{ width: '60px', padding: '6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                    />

                    <button 
                      onClick={() => handleRemoveStep(index)}
                      style={{ 
                        marginLeft: 'auto', 
                        padding: '6px 10px', 
                        backgroundColor: '#fee2e2', 
                        color: '#ef4444', 
                        border: 'none', 
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: 600
                      }}
                    >
                      제거
                    </button>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
                <button 
                  onClick={handleAddStep}
                  style={{ 
                    flex: 1, 
                    padding: '8px 12px', 
                    backgroundColor: '#f1f5f9', 
                    color: '#475569', 
                    border: '1px solid #cbd5e1', 
                    borderRadius: '8px', 
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 600
                  }}
                >
                  ➕ 결재 차수 추가
                </button>
              </div>

              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                style={{
                  width: '100%',
                  padding: '12px',
                  backgroundColor: '#3b82f6',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '14px',
                  opacity: isSubmitting ? 0.6 : 1
                }}
              >
                {isSubmitting ? '상신 중...' : '📤 전자결재 상신'}
              </button>

              {msg && (
                <div style={{ 
                  marginTop: '12px', 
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
              왼쪽 대장에서 결재를 상신할 문서를 먼저 선택하십시오.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
