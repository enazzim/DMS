import React, { useState } from 'react';
import type { DrawingBomDto, DocumentResponse } from '../api/documentApi';
import { searchSmartManagerBomTreeApi } from '../api/documentApi';

interface SmartManagerBomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectItems: (selectedBoms: DrawingBomDto[]) => void;
  allDocs: DocumentResponse[];
}

export const SmartManagerBomModal: React.FC<SmartManagerBomModalProps> = ({ isOpen, onClose, onSelectItems, allDocs }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [bomTreeItems, setBomTreeItems] = useState<DrawingBomDto[]>([]);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]); // itemCode 기반 선택 상태
  const [searchLoading, setSearchLoading] = useState(false);

  if (!isOpen) return null;

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      alert('검색할 도면번호를 입력해 주세요.');
      return;
    }
    setSearchLoading(true);
    try {
      const results = await searchSmartManagerBomTreeApi(searchTerm.trim());
      // 수신 도면 대장(allDocs)에 해당 품목 코드가 도면으로 실재하는지 맵핑 판별
      const mapped = results.map(item => {
        const foundDoc = allDocs.find(d => d.docNumber === item.itemCode);
        return {
          ...item,
          childDocumentId: foundDoc ? foundDoc.documentId : undefined,
          childDocNumber: foundDoc ? foundDoc.docNumber : undefined,
          childTitle: foundDoc ? foundDoc.title : undefined,
          externalItemId: foundDoc ? 'LINK' : item.externalItemId
        };
      });
      setBomTreeItems(mapped);
    } catch (e) {
      console.error(e);
      alert('BOM 트리 검색 중 오류가 발생했습니다.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleToggleSelect = (itemCode: string) => {
    if (selectedKeys.includes(itemCode)) {
      setSelectedKeys(selectedKeys.filter((code) => code !== itemCode));
    } else {
      setSelectedKeys([...selectedKeys, itemCode]);
    }
  };

  const handleToggleAll = () => {
    if (selectedKeys.length === bomTreeItems.length) {
      setSelectedKeys([]);
    } else {
      setSelectedKeys(bomTreeItems.map(item => item.itemCode));
    }
  };

  const handleApply = () => {
    // 💡 선택된 품목 중 도면이 연결된(childDocumentId가 존재하는) 품목들만 최종 추출!
    const targetItems = bomTreeItems.filter(item => 
      selectedKeys.includes(item.itemCode) && item.childDocumentId !== undefined
    );
    
    if (targetItems.length === 0) {
      alert('선택한 항목 중 DMS 도면 대장에 등록되어 연동 가능한 도면(공정품)이 존재하지 않습니다.\n도면이 매핑된 행만 가져올 수 있습니다.');
      return;
    }

    onSelectItems(targetItems);
    setSelectedKeys([]);
    setBomTreeItems([]);
    setSearchTerm('');
    onClose();
  };

  const badgeStyle = (bgColor: string, color: string): React.CSSProperties => ({
    backgroundColor: bgColor,
    color: color,
    padding: '3px 8px',
    borderRadius: '4px',
    fontSize: '11px',
    fontWeight: '700',
    display: 'inline-block'
  });

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
      <div style={{ backgroundColor: '#ffffff', width: '720px', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
        {/* 모달 헤더 */}
        <div style={{ padding: '20px 24px', backgroundColor: '#0f172a', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ fontSize: '17px', fontWeight: '700', margin: 0 }}>🏢 SmartManager BOM 구조 가져오기</h3>
            <p style={{ fontSize: '12px', color: '#94a3b8', margin: '4px 0 0 0' }}>상위 도면번호 하위의 BOM 트리 정전개 구조를 검색하고 도면 연동 품목들을 획득합니다.</p>
          </div>
          <button onClick={onClose} style={{ backgroundColor: 'transparent', color: '#94a3b8', border: 'none', fontSize: '20px', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
        </div>

        {/* 도면 검색 영역 */}
        <div style={{ padding: '16px 24px', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', gap: '10px', alignItems: 'center' }}>
          <span style={{ fontSize: '13px', fontWeight: '700', color: '#334155', whiteSpace: 'nowrap' }}>검색 도면번호:</span>
          <input
            type="text"
            placeholder="하위 BOM 구조를 전개할 상위 도면번호 입력 (예: TB44-0073_A)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            style={{ flex: 1, padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
          />
          <button
            onClick={handleSearch}
            disabled={searchLoading}
            style={{ backgroundColor: '#2563eb', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}
          >
            {searchLoading ? '전개 중...' : 'BOM 전개'}
          </button>
        </div>

        {/* 정전개 트리 테이블 */}
        <div style={{ maxHeight: '300px', overflowY: 'auto', padding: '0 24px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginTop: '12px' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569', backgroundColor: '#f8fafc' }}>
                <th style={{ padding: '10px 8px', width: '50px', textAlign: 'center' }}>
                  <input
                    type="checkbox"
                    checked={bomTreeItems.length > 0 && selectedKeys.length === bomTreeItems.length}
                    onChange={handleToggleAll}
                    disabled={bomTreeItems.length === 0}
                    style={{ cursor: 'pointer' }}
                  />
                </th>
                <th style={{ padding: '10px 8px', width: '70px', textAlign: 'center' }}>Level</th>
                <th style={{ padding: '10px 8px', width: '160px' }}>도면/품목 코드</th>
                <th style={{ padding: '10px 8px' }}>도면/품목명</th>
                <th style={{ padding: '10px 8px', width: '150px', textAlign: 'center' }}>DMS 도면 매핑 상태</th>
              </tr>
            </thead>
            <tbody>
              {bomTreeItems.length > 0 ? (
                bomTreeItems.map((item) => {
                  const isChecked = selectedKeys.includes(item.itemCode);
                  const isMapped = item.childDocumentId !== undefined;
                  
                  return (
                    <tr
                      key={item.itemCode}
                      onClick={() => handleToggleSelect(item.itemCode)}
                      style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer', backgroundColor: isChecked ? '#eff6ff' : 'transparent' }}
                    >
                      <td style={{ padding: '10px 8px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelect(item.itemCode)}
                          style={{ cursor: 'pointer' }}
                        />
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'center', fontWeight: 'bold', color: '#64748b' }}>
                        L{item.level}
                      </td>
                      <td style={{ padding: '10px 8px', fontFamily: 'monospace', fontWeight: '700', color: isMapped ? '#2563eb' : '#475569' }}>
                        {item.itemCode}
                      </td>
                      <td style={{ padding: '10px 8px', color: isMapped ? '#0f172a' : '#64748b' }}>
                        {item.itemName}
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'center' }}>
                        {isMapped ? (
                          <span style={badgeStyle('#dcfce7', '#15803d')}>🟢 연결됨 (DMS)</span>
                        ) : (
                          <span style={badgeStyle('#f1f5f9', '#475569')}>⚪ 매핑없음 (원자재)</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#94a3b8' }}>
                    상단 도면번호를 입력하고 **[BOM 전개]** 버튼을 클릭하여 하위 계층을 조회하십시오.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 모달 푸터 */}
        <div style={{ padding: '16px 24px', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '13px', color: '#475569', fontWeight: '600' }}>
            선택된 품목: <strong style={{ color: '#2563eb' }}>{selectedKeys.length}</strong> 건 
            {selectedKeys.length > 0 && (
              <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '6px' }}>
                (가져오기 시 도면 매핑완료 품목인 <strong style={{ color: '#15803d' }}>{bomTreeItems.filter(item => selectedKeys.includes(item.itemCode) && item.childDocumentId !== undefined).length}</strong>건만 이식됩니다)
              </span>
            )}
          </span>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={onClose} style={{ backgroundColor: '#ffffff', color: '#475569', border: '1px solid #cbd5e1', padding: '8px 16px', borderRadius: '8px', fontWeight: '600', fontSize: '13px', cursor: 'pointer' }}>
              취소
            </button>
            <button
              onClick={handleApply}
              disabled={selectedKeys.length === 0}
              style={{ backgroundColor: selectedKeys.length > 0 ? '#059669' : '#cbd5e1', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: '700', fontSize: '13px', cursor: selectedKeys.length > 0 ? 'pointer' : 'not-allowed' }}
            >
              🔗 선택 도면 BOM으로 가져오기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
