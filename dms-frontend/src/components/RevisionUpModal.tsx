import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { createDocumentApi } from '../api/documentApi';
import type { DocumentResponse } from '../api/documentApi';

interface RevisionUpModalProps {
  isOpen: boolean;
  doc: DocumentResponse | null;
  onClose: () => void;
  onSuccessRevision: (newRevisionDoc: DocumentResponse) => void;
}

export const RevisionUpModal: React.FC<RevisionUpModalProps> = ({ isOpen, doc, onClose, onSuccessRevision }) => {
  const [newRevision, setNewRevision] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [stage, setStage] = useState<'DEVELOPMENT' | 'MASS_PRODUCTION'>('DEVELOPMENT');
  const [partNumber, setPartNumber] = useState('');

  useEffect(() => {
    if (doc) {
      // 1. 기존 도면 정보 및 격상 초기값 판별 (결재 상태인 DRAFT/ACTIVE와 무관하게 도면의 정식 명칭 기준 분류)
      const isCurrentMass = (doc.revision || '').startsWith('양산') || (doc.title || '').includes('[양산확정]');
      const isCurrentDev = !isCurrentMass;
      
      // 2. 초기 개정 단계 지정 (기존 도면이 양산이면 신규 개정도 양산이 디폴트)
      setStage(isCurrentMass ? 'MASS_PRODUCTION' : 'DEVELOPMENT');

      const cleanRev = doc.revision.replace('개발', '').replace('양산', '').trim();

      // 사내 품번 초기화 지정 (시제품 미발급인 경우 빈 칸으로 대기시켜 양산 시 필수 입력을 돕는다)
      const rawPartNum = doc.partNumber || '';
      const isUnissued = rawPartNum.includes('미발급') || rawPartNum.includes('시제품') || rawPartNum.trim() === '';
      setPartNumber(isUnissued ? '' : rawPartNum);
      
      // 3. 기존 도면이 개발도면인데 초기 개정 단계가 양산(MASS_PRODUCTION)인 경우 ➔ 'V1'으로 메이저 격상 추천
      // (단, 기존 도면이 이미 양산도면인 상태에서 개정 시에는 마이너 업그레이드를 추천하므로 아래 4번 분기로 유도)
      const isTargetMass = isCurrentMass; // 현재 도면이 양산이면 목표 단계도 양산
      if (isCurrentDev && isTargetMass) {
        setNewRevision('V1');
      } 
      // 4. 기존 도면이 양산도면인 경우 ➔ 마이너 버전 업그레이드 추천 (예: V1 ➔ V1-1, V1-1 ➔ V1-2)
      else if (isCurrentMass) {
        if (cleanRev.includes('-')) {
          const parts = cleanRev.split('-');
          const base = parts[0];
          const minorStr = parts[1];
          const minorNum = parseInt(minorStr, 10);
          if (!isNaN(minorNum)) {
            setNewRevision(`${base}-${minorNum + 1}`);
            return;
          }
        }
        setNewRevision(`${cleanRev}-1`);
      } 
      // 5. 그 외 일반 개정 상황 (개발 ➔ 개발 개정 등)
      else {
        if (cleanRev.includes('-')) {
          const parts = cleanRev.split('-');
          const base = parts[0];
          const minorStr = parts[1];
          const minorNum = parseInt(minorStr, 10);
          if (!isNaN(minorNum)) {
            setNewRevision(`${base}-${minorNum + 1}`);
            return;
          }
        }
        setNewRevision(`${cleanRev}-1`);
      }
    }
  }, [doc, isOpen]);

  if (!isOpen || !doc) return null;

  const MAX_FILE_SIZE_MB = 500;
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

  const validateAndSetFile = (file: File) => {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      alert(`[경고] 첨부 개정 도면 용량이 500MB를 초과합니다. (선택 파일: ${(file.size / (1024 * 1024)).toFixed(1)} MB)\n500MB 이하의 CAD/PDF 파일만 업로드 가능합니다.`);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!changeReason.trim()) {
      alert('개정 사유(예: 거래처 사양 변경으로 전선 길이 5cm 연장)를 작성해 주세요!');
      return;
    }

    const isCurrentDev = (doc.revision || '').startsWith('개발') || (doc.title || '').includes('[개발/시제품]');
    const isNewMass = stage === 'MASS_PRODUCTION';
    const isTransitionFromDevToMass = isCurrentDev && isNewMass;

    if (isNewMass && (!partNumber || partNumber.trim() === '' || partNumber.includes('미발급') || partNumber.includes('시제품'))) {
      alert('양산 확정 시에는 반드시 올바른 사내 품번(Part Number)을 필수 기입해야 합니다!');
      return;
    }

    if (!selectedFile && !isTransitionFromDevToMass) {
      alert('동일 단계 내의 개정 차수 변경 시에는 신규 개정 도면 파일(.pdf, .dwg)을 반드시 업로드해야 합니다!');
      return;
    }

    const isMassProd = stage === 'MASS_PRODUCTION';

    let formattedRevision = newRevision.trim();
    if (!formattedRevision.startsWith('개발') && !formattedRevision.startsWith('양산')) {
      formattedRevision = (isMassProd ? '양산' : '개발') + formattedRevision;
    }

    const cleanTitle = doc.title.replace(/^\[.*?\]\s*/, '').replace(/\(개정:.*?\)/, '');
    const formattedTitle = (isMassProd ? '[양산확정] ' : '[개발/시제품] ') + cleanTitle;

    const payload = {
      docNumber: doc.docNumber,
      title: formattedTitle,
      docType: doc.docType,
      authorId: 1,
      partNumber: partNumber.trim(),
      partName: doc.partName,
      revision: formattedRevision,
      cadType: doc.cadType,
      scale: doc.scale,
      bomList: doc.bomList || [],
      changeReason: changeReason
    };

    try {
      const res = await createDocumentApi(payload);
      const docId = doc.documentId;

      // 💡 파일이 선택된 경우에만 업로드 API 호출 (파일 미업로드 시 이전 도면 파일이 스마트 상속됨)
      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        await axios.post(`/api/v1/documents/${docId}/upload`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }

      alert(`[도면 개정 완료] 도면 [${doc.docNumber}] 이 ${formattedRevision} 차수로 개정되었습니다!\n${selectedFile ? '(신규 파일 등록 완료)' : '(이전 버전의 도면 파일이 상속 연계됨)'}`);
      onSuccessRevision({
        ...res,
        version: res.version,
        revision: formattedRevision
      });
      onClose();
    } catch (err) {
      console.error(err);
      alert('개정 등록 중 서버 오류가 발생했습니다.');
    }
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(15, 23, 42, 0.65)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
      <div style={{ backgroundColor: '#ffffff', width: '640px', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)', overflow: 'hidden' }}>
        {/* 모달 헤더 */}
        <div style={{ padding: '20px 24px', backgroundColor: '#0f172a', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ fontSize: '18px', fontWeight: '700', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>🔄 도면 차수 개정 등록 (Revision Up)</span>
            </h3>
            <p style={{ fontSize: '12.5px', color: '#94a3b8', margin: '4px 0 0 0' }}>
              동일 도면 번호[{doc.docNumber}]의 최신 개정 도면을 등록하고 구버전을 이력 보존합니다.
            </p>
          </div>
          <button onClick={onClose} style={{ backgroundColor: 'transparent', color: '#94a3b8', border: 'none', fontSize: '20px', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '24px' }}>
          {/* 도면 라이프사이클 단계 선택 */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ fontSize: '13px', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '8px' }}>
              ⚙️ 개정 도면 라이프사이클 단계 *
            </label>
            <div style={{ display: 'flex', gap: '16px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', cursor: 'pointer', fontWeight: stage === 'DEVELOPMENT' ? '700' : '400', color: stage === 'DEVELOPMENT' ? '#2563eb' : '#475569' }}>
                <input
                  type="radio"
                  name="modal-stage"
                  value="DEVELOPMENT"
                  checked={stage === 'DEVELOPMENT'}
                  onChange={() => {
                    setStage('DEVELOPMENT');
                    const cleanRev = doc.revision.replace('개발', '').replace('양산', '').trim();
                    if (!cleanRev.includes('-')) {
                      setNewRevision(`${cleanRev}-1`);
                    } else {
                      const parts = cleanRev.split('-');
                      const base = parts[0];
                      const minorStr = parts[1];
                      const minorNum = parseInt(minorStr, 10);
                      if (!isNaN(minorNum)) {
                        setNewRevision(`${base}-${minorNum + 1}`);
                      }
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                />
                🧪 [개발] 시제품 개발 도면 (DEVELOPMENT)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', cursor: 'pointer', fontWeight: stage === 'MASS_PRODUCTION' ? '700' : '400', color: stage === 'MASS_PRODUCTION' ? '#059669' : '#475569' }}>
                <input
                  type="radio"
                  name="modal-stage"
                  value="MASS_PRODUCTION"
                  checked={stage === 'MASS_PRODUCTION'}
                  onChange={() => {
                    setStage('MASS_PRODUCTION');
                    const isCurrentMass = (doc.revision || '').startsWith('양산') || (doc.title || '').includes('[양산확정]');
                    const cleanRev = doc.revision.replace('개발', '').replace('양산', '').trim();
                    
                    if (isCurrentMass) {
                      // 기존 도면이 이미 양산도면이면 마이너 업그레이드 적용 (V1 ➔ V1-1, V1-1 ➔ V1-2)
                      if (cleanRev.includes('-')) {
                        const parts = cleanRev.split('-');
                        const base = parts[0];
                        const minorStr = parts[1];
                        const minorNum = parseInt(minorStr, 10);
                        if (!isNaN(minorNum)) {
                          setNewRevision(`${base}-${minorNum + 1}`);
                        }
                      } else {
                        setNewRevision(`${cleanRev}-1`);
                      }
                    } else {
                      // 개발 ➔ 양산 최초 격상 시에는 메이저 격상 추천 (V1)
                      const base = cleanRev.split('-')[0];
                      setNewRevision(base);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                />
                📦 [양산] 양산 확정 도면 (MASS_PRODUCTION)
              </label>
            </div>
          </div>

          {/* 이전 차수 vs 신규 차수 vs 사내 품번 정보 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '16px', backgroundColor: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>
            <div>
              <label style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', display: 'block' }}>기존 도면 차수</label>
              <div style={{ fontSize: '14px', fontWeight: '700', color: '#64748b', marginTop: '4px' }}>{doc.revision}</div>
              
              <label style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', display: 'block', marginTop: '8px' }}>기존 사내 품번</label>
              <div style={{ fontSize: '13px', fontWeight: '700', color: '#64748b', marginTop: '2px' }}>{doc.partNumber || '미발급'}</div>
            </div>
            <div>
              <label style={{ fontSize: '12px', color: '#2563eb', fontWeight: '600', display: 'block' }}>신규 개정 차수 *</label>
              <input
                type="text"
                required
                value={newRevision}
                onChange={(e) => setNewRevision(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', border: '2px solid #2563eb', borderRadius: '6px', fontSize: '14px', fontWeight: '700', color: '#2563eb', outline: 'none', marginTop: '4px', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: stage === 'MASS_PRODUCTION' ? '#059669' : '#475569', fontWeight: '600', display: 'block' }}>
                사내 품번 (Part Number) {stage === 'MASS_PRODUCTION' ? '*' : ''}
              </label>
              <input
                type="text"
                required={stage === 'MASS_PRODUCTION'}
                placeholder={stage === 'MASS_PRODUCTION' ? '예: SM-MAT-101' : '미발급 (시제품 샘플)'}
                value={partNumber}
                onChange={(e) => setPartNumber(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: stage === 'MASS_PRODUCTION' ? '2px solid #059669' : '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontSize: '14px',
                  fontWeight: '700',
                  color: stage === 'MASS_PRODUCTION' ? '#059669' : '#334155',
                  outline: 'none',
                  marginTop: '4px',
                  boxSizing: 'border-box',
                  backgroundColor: stage === 'MASS_PRODUCTION' ? '#ffffff' : '#f1f5f9'
                }}
              />
            </div>
          </div>

          {/* 개정 사유 입력 */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ fontSize: '13px', fontWeight: '700', color: '#334155', display: 'block', marginBottom: '6px' }}>
              📌 개정 변경 사유 (History Audit Log) *
            </label>
            <textarea
              required
              rows={3}
              placeholder="예: 바이어 사양 변경 요청으로 인해 커넥터 핀 12P ➔ 16P 변경 및 하네스 전선 길이를 5cm 연장함."
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13.5px', outline: 'none', boxSizing: 'border-box' }}
            />
          </div>

          {/* 신규 개정 도면 파일 드래그 앤 드롭 구역 (시스템 일괄 업로드 규격) */}
          {(() => {
            const isCurrentDev = (doc.revision || '').startsWith('개발') || (doc.title || '').includes('[개발/시제품]');
            const isNewMass = stage === 'MASS_PRODUCTION';
            const isTransitionFromDevToMass = isCurrentDev && isNewMass;

            return (
              <div style={{ marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontSize: '13px', fontWeight: '700', color: '#334155' }}>
                  📁 신규 개정 도면 파일 첨부 {isTransitionFromDevToMass ? '(선택사항)' : '*(필수)'}
                </label>
                <span style={{ fontSize: '11.5px', color: isTransitionFromDevToMass ? '#059669' : '#e11d48', fontWeight: '600' }}>
                  {isTransitionFromDevToMass 
                    ? '💡 개발에서 양산 격상 시에는 이전 파일이 자동 상속됩니다.' 
                    : '⚠️ 개정 차수 변경 시에는 신규 파일을 필수로 등록해야 합니다.'}
                </span>
              </div>
            );
          })()}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            style={{
              border: isDragging ? '2px dashed #2563eb' : selectedFile ? '2px dashed #059669' : '2px dashed #94a3b8',
              borderRadius: '12px',
              padding: '20px',
              textAlign: 'center',
              backgroundColor: isDragging ? '#eff6ff' : selectedFile ? '#f0fdf4' : '#fafafa',
              marginBottom: '24px',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
          >
            <input
              type="file"
              id="revision-file-upload"
              accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg,.zip"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            <label htmlFor="revision-file-upload" style={{ cursor: 'pointer', display: 'block' }}>
              <div style={{ fontSize: '32px', marginBottom: '6px' }}>
                {isDragging ? '📥' : selectedFile ? '📄' : '📁'}
              </div>
              <div style={{ fontSize: '14px', fontWeight: '700', color: isDragging ? '#2563eb' : selectedFile ? '#166534' : '#1e293b' }}>
                {isDragging
                  ? '여기에 신규 개정 도면 파일을 놓아주세요!'
                  : selectedFile
                  ? `선택된 개정 도면: ${selectedFile.name}`
                  : `클릭하거나 여기에 신규 ${newRevision} 차수 CAD / PDF 도면을 끌어다 놓으세요`}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                {selectedFile
                  ? `용량: ${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB | 500MB 대용량 S3 업로드 지원`
                  : '지원 파일: PDF, AutoCAD (.dwg, .dxf), 이미지 (.png, .jpg), 대용량 (.zip) [최대 500MB]'}
              </div>
            </label>
          </div>

          {/* 모달 푸터 버튼 */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{ backgroundColor: '#ffffff', color: '#475569', border: '1px solid #cbd5e1', padding: '10px 18px', borderRadius: '8px', fontWeight: '600', fontSize: '13.5px', cursor: 'pointer' }}
            >
              취소
            </button>
            <button
              type="submit"
              style={{ backgroundColor: '#2563eb', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '700', fontSize: '13.5px', cursor: 'pointer' }}
            >
              🔄 {newRevision} 차수 개정 완료 & 이력 저장
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
