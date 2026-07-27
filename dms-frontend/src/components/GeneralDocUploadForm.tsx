import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { createDocumentApi, getDocumentApi } from '../api/documentApi';
import type { DocumentCreateRequest } from '../api/documentApi';

interface GeneralDocUploadFormProps {
  onSuccessNavigate?: (documentId: number) => void;
  editDocumentId?: number | null;
}

interface MiniDocRecord {
  documentId: number;
  docNumber: string;
  title: string;
  docType: 'EXTERNAL' | 'INTERNAL';
  fileName: string;
  createdAt: string;
}

// 📝 기안용 6종 표준 실무 마크다운 템플릿 정의
const FORM_TEMPLATES = {
  GENERAL: `[기안 목적]
- 사내 업무 개선 및 공정 지침 공유를 위한 기안입니다.

[상세 기안 내용]
1. 안건명: 
2. 관련 부서: 
3. 구체적 논의/지시 사항:
   - 
   - 
4. 추진 일정: 
5. 기대 효과: `,

  PURCHASE: `[품의 개요]
- 사내 설비 보완, 원자재 조달 또는 업무 지원 장비 구매를 위해 예산 집행을 청구합니다.

[품의 상세 정보]
1. 품의 품목명: 
2. 구매 수량 및 단위: 
3. 예상 집행 금액: 금              원 (₩            )
4. 거래처 / 제조사 정보: 
5. 구매 필요성 및 사유: 
6. 기대 효과 및 도입 후 용도: `,

  LEAVE: `[휴가 신청 개요]
- 사내 복지 규정에 의거하여 아래와 같이 근태/휴가를 신청하오니 승인하여 주시기 바랍니다.

[휴가 상세 내역]
1. 휴가 구분: (연차 / 반차 / 조퇴 / 병가 / 경조휴가 / 공가)
2. 휴가 기간: 2026년   월   일 ~ 2026년   월   일 (총   일간)
3. 휴가 사유: 
4. 비상 연락처: 
5. 업무 대행 및 인수인계 사항: 
   - 대행자: 
   - 주요 인수인계 내용: `,

  EXPENSE: `[지출 결의 개요]
- 사내 경비 집행 기준에 의거하여 발생한 비용 청구 및 정산을 결의합니다.

[지출 세부 내역]
1. 집행 일자: 2026년   월   일
2. 집행 부서 / job / 집행자: 
3. 지출 금액: 금              원 (₩            )
4. 사용 목적 및 사유: 
5. 결제 구분: (개인카드 청구 / 법인카드 정산 / 현금 영수증)
6. 첨부 증빙: (영수증 실물 첨부 / 온라인 매출전표 첨부) `,

  EXTERNAL: `[외부 수신 문서 개요]
- 바이어 또는 협력사 등 사외로부터 접수한 중요 문서를 사내 배포 및 보존하기 위해 기안합니다.

[문서 접수 상세]
1. 발신 기관 / 업체명: 
2. 접수 일시: 2026년   월   일
3. 외부 문서명 / 관리번호: 
4. 주요 핵심 내용 요약:
   - 
5. 사내 영향도 및 조치 사항: 
   - 관련 부서 검토 항목: `,

  ETC: `[기안 개요]
- 기타 행정 및 임의 품의 사안에 대한 기안서입니다.

[기안 서술 내용]
- 자유롭게 본문 내용을 서술하십시오. `
};

type FormType = keyof typeof FORM_TEMPLATES;

export const GeneralDocUploadForm: React.FC<GeneralDocUploadFormProps> = ({ onSuccessNavigate, editDocumentId }) => {
  const [docNumber, setDocNumber] = useState('');
  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState<'EXTERNAL' | 'INTERNAL'>('INTERNAL');
  const [authorId, setAuthorId] = useState<number>(1); // 1: 홍길동 수석연구원
  
  // 📝 양식 구분 및 본문 내용 상태
  const [formType, setFormType] = useState<FormType>('GENERAL');
  const [description, setDescription] = useState(FORM_TEMPLATES.GENERAL);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [existingFiles, setExistingFiles] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [changeReason, setChangeReason] = useState('');

  // 실시간 동적 백엔드 DB 연동 일반 문서 목록
  const [recentDocs, setRecentDocs] = useState<MiniDocRecord[]>([]);

  // 📝 백엔드로부터 순차 증가 문서 자동 번호 획득 함수
  const fetchNextDocNumber = async (selectedForm: FormType) => {
    try {
      const response = await axios.get(`/api/v1/documents/next-number?formType=${selectedForm}`);
      const nextNum = response.data?.data || response.data || '';
      setDocNumber(nextNum);
    } catch (err) {
      console.error('자동 채번 로드 실패:', err);
    }
  };

  const fetchRecentDocuments = async () => {
    try {
      const response = await axios.get('/api/v1/documents');
      const docs = response.data?.data || response.data || [];
      if (Array.isArray(docs)) {
        const generalDocs = docs.filter((d: any) => 
          !d.isDeleted && 
          (d.partName === null || d.partName === '') && 
          (d.partNumber === null || d.partNumber === '')
        );
        const mapped: MiniDocRecord[] = generalDocs.map((d: any) => ({
          documentId: d.documentId || d.id,
          docNumber: d.docNumber,
          title: d.title,
          docType: d.docType,
          fileName: d.fileName || '첨부파일 없음',
          createdAt: d.createdAt ? new Date(d.createdAt).toLocaleDateString() : '방금 전'
        }));
        setRecentDocs(mapped.slice(0, 5));
      }
    } catch (e) {
      console.log('목록 갱신 실패');
    }
  };

  const loadExistingDocument = async (id: number) => {
    try {
      setLoading(true);
      const doc = await getDocumentApi(id);
      if (doc) {
        setDocNumber(doc.docNumber);
        setTitle(doc.title);
        setDocType(doc.docType);
        if (doc.description) {
          setDescription(doc.description);
        }
        if (doc.fileName) {
          setExistingFiles(doc.fileName.split(';').filter(Boolean));
        } else {
          setExistingFiles([]);
        }
        if (doc.authorId) {
          setAuthorId(doc.authorId);
        }
      }
    } catch (err: any) {
      setMessage(`[오류] 기존 문서 로드 실패: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 마운트 시 최초 자동 채번
  useEffect(() => {
    fetchRecentDocuments();
    if (editDocumentId) {
      loadExistingDocument(editDocumentId);
    } else {
      fetchNextDocNumber(formType);
    }
  }, [editDocumentId]);

  // 📝 양식 선택 드롭다운 체인지 핸들러
  const handleFormTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = e.target.value as FormType;
    setFormType(selected);
    
    // 자동 채번 문서 번호 갱신
    if (!editDocumentId) {
      fetchNextDocNumber(selected);
    }

    if (window.confirm('양식을 전환하시겠습니까? 현재 작성 중이던 본문 내용은 해당 양식 템플릿으로 덮어씌워집니다.')) {
      setDescription(FORM_TEMPLATES[selected]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const validateFile = (file: File): boolean => {
    const forbiddenExtensions = ['.exe', '.bat', '.cmd', '.sh', '.msi', '.com', '.vbs', '.scr', '.js'];
    const fileName = file.name.toLowerCase();
    const hasForbiddenExt = forbiddenExtensions.some(ext => fileName.endsWith(ext));
    if (hasForbiddenExt) {
      alert("보안 정책에 따라 실행 파일(.exe, .bat, .cmd, .sh 등)은 첨부할 수 없습니다.");
      return false;
    }

    const maxSize = 200 * 1024 * 1024; // 200MB
    if (file.size > maxSize) {
      alert("첨부파일 크기는 최대 200MB까지만 허용됩니다.");
      return false;
    }
    return true;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const addedFiles: File[] = [];
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        const file = e.dataTransfer.files[i];
        if (validateFile(file)) {
          addedFiles.push(file);
        }
      }
      setSelectedFiles(prev => [...prev, ...addedFiles]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const addedFiles: File[] = [];
      for (let i = 0; i < e.target.files.length; i++) {
        const file = e.target.files[i];
        if (validateFile(file)) {
          addedFiles.push(file);
        }
      }
      setSelectedFiles(prev => [...prev, ...addedFiles]);
    }
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleRemoveExistingFile = (index: number) => {
    setExistingFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      alert('제목과 기안 본문은 필수 입력 사항입니다.');
      return;
    }

    setLoading(true);
    setMessage(null);
    setUploadProgress(10);

    const newFileNames = selectedFiles.map(f => f.name);
    const finalMergedFileNames = [...existingFiles, ...newFileNames].join(';');

    const payload: DocumentCreateRequest = {
      docNumber: docNumber.trim(),
      title: title.trim(),
      docType,
      authorId,
      description: description.trim(),
      changeReason: editDocumentId ? changeReason : undefined,
      fileName: finalMergedFileNames || undefined,
      formType: formType
    };

    try {
      const response: any = await createDocumentApi(payload);
      const docId = editDocumentId || response?.documentId || response?.id;
      
      setUploadProgress(40);

      if (selectedFiles.length > 0 && docId) {
        let currentProgress = 40;
        const progressStep = 50 / selectedFiles.length;

        for (const file of selectedFiles) {
          const formData = new FormData();
          formData.append('file', file);

          try {
            await axios.post(`/api/v1/documents/${docId}/upload`, formData, {
              headers: { 'Content-Type': 'multipart/form-data' }
            });
            currentProgress += progressStep;
            setUploadProgress(Math.min(90, Math.round(currentProgress)));
          } catch (uploadErr) {
            console.warn('파일 바인딩 에러:', file.name, uploadErr);
          }
        }
      }

      setUploadProgress(100);
      await fetchRecentDocuments();
      const fileSummaryStr = finalMergedFileNames ? finalMergedFileNames : '첨부파일 없음';
      setMessage(`[성공] 일반 문서 기안 등록 완료! (문서 ID: #${docId}, 파일: ${fileSummaryStr})`);
      
      if (!editDocumentId) {
        setTitle('');
        const nextForm = formType;
        setDescription(FORM_TEMPLATES[nextForm]);
        fetchNextDocNumber(nextForm);
        setSelectedFiles([]);
        setExistingFiles([]);
      }
    } catch (err: any) {
      setMessage(`[오류] 문서 등록 실패: ${err.response?.data?.message || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 14px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box'
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '13px',
    fontWeight: '600',
    color: '#334155',
    marginBottom: '6px'
  };

  const badgeStyle = (bgColor: string, color: string): React.CSSProperties => ({
    backgroundColor: bgColor,
    color: color,
    padding: '3px 8px',
    borderRadius: '12px',
    fontSize: '11.5px',
    fontWeight: '700',
    display: 'inline-block',
  });

  return (
    <div style={{ width: '100%', padding: '24px', backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
      
      <div style={{ borderBottom: '2px solid #2563eb', paddingBottom: '12px', marginBottom: '24px' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#0f172a', margin: 0 }}>
          {editDocumentId ? `✏️ 일반 문서 기안 정보 수정 (문서 ID: #${editDocumentId})` : '📄 일반 문서 기안 등록'}
        </h2>
        <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px', margin: 0 }}>
          사내 규격서, 공문서, 시험 보고서 등의 일반 텍스트 문서를 작성하고 전자결재선 지정을 위한 기안을 등록합니다.
        </p>
      </div>

      {message && (
        <div style={{ padding: '12px 16px', borderRadius: '8px', backgroundColor: message.startsWith('[성공]') ? '#f0fdf4' : '#fef2f2', border: `1px solid ${message.startsWith('[성공]') ? '#bbf7d0' : '#fecaca'}`, color: message.startsWith('[성공]') ? '#166534' : '#991b1b', fontSize: '13.5px', fontWeight: '600', marginBottom: '20px' }}>
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: editDocumentId ? '1fr 1fr' : '1fr', gap: '20px', marginBottom: '20px' }}>
          {editDocumentId && (
            <div>
              <label style={labelStyle}>📄 문서 번호 *</label>
              <input
                type="text"
                value={docNumber}
                readOnly
                required
                disabled={loading}
                style={{ ...inputStyle, backgroundColor: '#f1f5f9', cursor: 'not-allowed', color: '#475569', fontWeight: '600' }}
              />
            </div>
          )}
          <div>
            <label style={labelStyle}>🏷️ 문서 제목 *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 2분기 공정 품질 실태 보고서"
              required
              disabled={loading}
              style={inputStyle}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
          <div>
            <label style={labelStyle}>🌐 수신 구분 *</label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as 'EXTERNAL' | 'INTERNAL')}
              disabled={loading}
              style={inputStyle}
            >
              <option value="INTERNAL">내부 결재 문서 (INTERNAL)</option>
              <option value="EXTERNAL">외부 접수 문서 (EXTERNAL)</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>👤 기안 작성자 (시뮬레이션)</label>
            <select
              value={authorId}
              onChange={(e) => setAuthorId(parseInt(e.target.value))}
              disabled={loading}
              style={inputStyle}
            >
              <option value={1}>홍길동 수석연구원 (User 1)</option>
              <option value={2}>김철수 부서장 (User 2)</option>
              <option value={3}>이영희 품질팀장 (User 3)</option>
            </select>
          </div>
        </div>

        {/* 📝 기안 양식 템플릿 드롭다운 선택 필드 */}
        <div style={{ marginBottom: '20px' }}>
          <label style={labelStyle}>📑 기안 서식 양식 선택 (본문 템플릿 자동 바인딩)</label>
          <select
            value={formType}
            onChange={handleFormTypeChange}
            disabled={loading}
            style={{ ...inputStyle, border: '1px solid #6366f1', color: '#4f46e5', fontWeight: '600' }}
          >
            <option value="GENERAL">일반 업무 기안서</option>
            <option value="PURCHASE">구매 / 비용 품의서</option>
            <option value="LEAVE">근태 / 휴가 신청서</option>
            <option value="EXPENSE">지출 결의서</option>
            <option value="EXTERNAL">외부 수신 문서 확인서</option>
            <option value="ETC">기타 양식</option>
          </select>
        </div>

        {/* 📝 기안 본문 내용 서술 에디터 영역 */}
        <div style={{ marginBottom: '20px' }}>
          <label style={labelStyle}>📝 기안서 본문 상세 서술 *</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            disabled={loading}
            placeholder="기안서 본문 내용을 상세히 작성해 주세요."
            rows={12}
            style={{
              ...inputStyle,
              fontFamily: 'monospace',
              fontSize: '13.5px',
              lineHeight: '1.6',
              resize: 'vertical',
              height: '240px'
            }}
          />
        </div>

        {/* 📁 파일 업로드 드롭존 */}
        <div style={{ marginBottom: '24px' }}>
          <label style={labelStyle}>📁 일반 문서 파일 첨부 (PDF, DOCX 등, 다중 첨부 가능)</label>
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => document.getElementById('file-input')?.click()}
            style={{
              padding: '24px',
              border: isDragging ? '2px dashed #2563eb' : '2px dashed #cbd5e1',
              borderRadius: '10px',
              backgroundColor: isDragging ? '#eff6ff' : '#f8fafc',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            <input
              id="file-input"
              type="file"
              multiple
              onChange={handleFileChange}
              style={{ display: 'none' }}
              disabled={loading}
            />
            <span style={{ fontSize: '24px', display: 'block', marginBottom: '6px' }}>📤</span>
            <span style={{ fontSize: '13.5px', color: '#475569', fontWeight: '500' }}>
              이곳에 문서를 드래그 앤 드롭하거나 클릭하여 파일을 다중 추가하세요.
            </span>
            <span style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              (실행 파일 .exe, .bat 등 제외, 최대 용량 200MB 제한)
            </span>
          </div>

          {/* 기존 첨부파일 목록 (수정 모드) */}
          {existingFiles.length > 0 && (
            <div style={{ marginTop: '14px', width: '100%', textAlign: 'left' }}>
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#0f172a', display: 'block', marginBottom: '8px' }}>
                📂 기존 등록 유지 파일 목록 ({existingFiles.length}개):
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {existingFiles.map((fileName, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: '#ffffff' }}>
                    <span style={{ fontSize: '12.5px', color: '#0f172a', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, marginRight: '10px' }}>
                      💾 {fileName} (보존 상태)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExistingFile(idx)}
                      style={{ backgroundColor: 'transparent', border: 'none', color: '#ef4444', fontWeight: '700', cursor: 'pointer', fontSize: '12px', padding: '2px 6px' }}
                    >
                      ❌ 제거
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 신규 첨부파일 목록 */}
          {selectedFiles.length > 0 && (
            <div style={{ marginTop: '14px', width: '100%', textAlign: 'left' }}>
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#2563eb', display: 'block', marginBottom: '8px' }}>
                📎 신규 첨부 대기 파일 목록 ({selectedFiles.length}개):
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {selectedFiles.map((file, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', border: '1px solid #93c5fd', borderRadius: '6px', backgroundColor: '#eff6ff' }}>
                    <span style={{ fontSize: '12.5px', color: '#1e3a8a', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, marginRight: '10px' }}>
                      💾 {file.name} ({ (file.size / (1024 * 1024)).toFixed(2) } MB)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(idx)}
                      style={{ backgroundColor: 'transparent', border: 'none', color: '#ef4444', fontWeight: '700', cursor: 'pointer', fontSize: '12px', padding: '2px 6px' }}
                    >
                      ❌ 제거
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {loading && (
          <div style={{ marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px', color: '#2563eb', fontWeight: '600' }}>
              <span>백엔드 파일 업로드 진행률</span>
              <span>{uploadProgress}%</span>
            </div>
            <div style={{ width: '100%', height: '8px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `${uploadProgress}%`, height: '100%', backgroundColor: '#2563eb', transition: 'width 0.2s ease' }}></div>
            </div>
          </div>
        )}

        {editDocumentId && (
          <div style={{ marginBottom: '20px', padding: '16px', backgroundColor: '#fff5f5', border: '1px solid #fecaca', borderRadius: '10px' }}>
            <label style={{ ...labelStyle, color: '#991b1b' }}>⚠️ 일반 문서 수정 사유 * (필수 기입)</label>
            <input 
              type="text"
              required
              placeholder="예: 최신 규격 개정에 따른 문항 수정 반영"
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              style={{ ...inputStyle, border: '1px solid #fecaca' }}
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%',
            backgroundColor: editDocumentId ? '#059669' : '#2563eb',
            color: '#ffffff',
            fontWeight: '700',
            fontSize: '15px',
            padding: '14px',
            borderRadius: '10px',
            border: 'none',
            cursor: 'pointer',
            marginBottom: '32px'
          }}
        >
          {loading ? '처리 진행 중...' : editDocumentId ? `💾 문서 ID #${editDocumentId} 수정 내용 저장` : '📁 일반 문서 파일 업로드 & 기안 등록'}
        </button>
      </form>

      {/* 📋 최하단: 등록된 최신 일반 문서 미니 테이블 */}
      <div style={{ borderTop: '2px solid #e2e8f0', paddingTop: '24px' }}>
        <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>📋 최근 등록된 일반 문서 (도면 정보 없음)</span>
          <span style={{ fontSize: '11px', backgroundColor: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: '10px', fontWeight: '700' }}>
            동적 갱신
          </span>
        </h3>
        
        <div style={{ border: '1px solid #cbd5e1', borderRadius: '10px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9', color: '#334155', textAlign: 'left', fontWeight: '600' }}>
                <th style={{ padding: '10px 12px' }}>문서 ID</th>
                <th style={{ padding: '10px 12px' }}>문서 번호</th>
                <th style={{ padding: '10px 12px' }}>문서 제목</th>
                <th style={{ padding: '10px 12px' }}>구분</th>
                <th style={{ padding: '10px 12px' }}>첨부 파일</th>
                <th style={{ padding: '10px 12px' }}>등록일</th>
              </tr>
            </thead>
            <tbody>
              {recentDocs.length > 0 ? (
                recentDocs.map((doc) => (
                  <tr
                    key={doc.documentId}
                    style={{ borderBottom: '1px solid #f1f5f9' }}
                  >
                    <td style={{ padding: '10px 12px', fontWeight: '700', color: '#64748b' }}>#{doc.documentId}</td>
                    <td style={{ padding: '10px 12px', fontWeight: '700', color: '#2563eb' }}>{doc.docNumber}</td>
                    <td style={{ padding: '10px 12px', fontWeight: '600', color: '#0f172a' }}>{doc.title}</td>
                    <td style={{ padding: '10px 12px' }}>
                      {doc.docType === 'INTERNAL' ? (
                        <span style={badgeStyle('#e0f2fe', '#0369a1')}>내부 결재 (INTERNAL)</span>
                      ) : (
                        <span style={badgeStyle('#dcfce7', '#15803d')}>외부 접수 (EXTERNAL)</span>
                      )}
                    </td>
                    <td style={{ padding: '10px 12px', color: '#475569' }}>📄 {doc.fileName}</td>
                    <td style={{ padding: '10px 12px', color: '#64748b' }}>{doc.createdAt}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                    등록된 일반 문서가 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
