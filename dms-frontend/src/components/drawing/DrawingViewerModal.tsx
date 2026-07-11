import { useState, useEffect } from 'react'
import { Dialog, DialogTitle, DialogContent, Box, Typography, IconButton, List, ListItem, ListItemButton, Chip, Divider, Button } from '@mui/material'
import { X, ArrowRightCircle } from 'lucide-react'
import PdfViewer from './PdfViewer'

interface HistoryItem {
  id: string;
  majorVersion: number;
  minorVersion: number;
  isLatest: string;
  changeType: string;
  changeReason: string;
  createdAt: string;
}

interface DrawingViewerModalProps {
  open: boolean;
  onClose: () => void;
  masterId: string;
  partNo: string;
  drawingType: 'DEV' | 'PROD';
  isDeleted?: boolean;
}

export default function DrawingViewerModal({ open, onClose, masterId, partNo, drawingType, isDeleted }: DrawingViewerModalProps) {
  const [histories, setHistories] = useState<HistoryItem[]>([])
  const [selectedHistory, setSelectedHistory] = useState<HistoryItem | null>(null)

  useEffect(() => {
    if (open && masterId) {
      fetch(`/api/drawings/${masterId}/history`)
        .then(res => {
          if (!res.ok) throw new Error('API fetch failed');
          return res.json();
        })
        .then(data => {
          if (Array.isArray(data)) {
            setHistories(data)
            setSelectedHistory(data[0] || null)
          } else {
            setHistories([])
          }
        })
        .catch(err => {
          console.error("이력 로드 실패:", err)
          setHistories([])
        })
    }
  }, [open, partNo])

  const handlePromote = async () => {
    if (!window.confirm('이 도면을 양산품(PROD) V1.0으로 이관하시겠습니까?')) return;
    try {
      const res = await fetch(`/api/drawings/${partNo}/promote`, { method: 'POST' })
      if (res.ok) {
        alert('양산 이관이 완료되었습니다.')
        window.location.reload()
      } else {
        const err = await res.json().catch(()=>({}))
        alert('이관 실패: ' + (err.error || '알 수 없는 오류'))
      }
    } catch (e) {
      alert('네트워크 오류')
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xl" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2 }}>
        <Typography variant="h6" component="span" sx={{ fontWeight: 'bold' }}>도면 상세 보기 ({partNo})</Typography>
        <IconButton onClick={onClose} size="small"><X /></IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 0, display: 'flex', height: '85vh' }}>
        {/* Left: History List */}
        <Box sx={{ width: 320, borderRight: 1, borderColor: 'divider', overflowY: 'auto', bgcolor: 'background.default' }}>
          <Typography variant="subtitle2" sx={{ p: 2, fontWeight: 'bold', color: 'text.secondary' }}>개정 이력 (최신순)</Typography>
          <Divider />
          <List disablePadding>
            {histories.map((h, i) => (
              <ListItem disablePadding key={h.id} divider>
                <ListItemButton 
                  selected={selectedHistory?.id === h.id}
                  onClick={() => setSelectedHistory(h)}
                  sx={{ flexDirection: 'column', alignItems: 'flex-start', p: 2 }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', mb: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
                      V{h.majorVersion}.{h.minorVersion}
                    </Typography>
                    {h.isLatest === 'Y' && <Chip label="최신본 / Active" color="success" size="small" />}
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{h.createdAt}</Typography>
                  <Typography variant="body2" sx={{ 
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%' 
                  }}>
                    {h.changeReason || '사유 없음'}
                  </Typography>
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Box>
        
        {/* Right: PDF Viewer */}
        <Box sx={{ flex: 1, position: 'relative' }}>
          {selectedHistory ? (
            <PdfViewer 
              pdfUrl={`/api/drawings/pdf/${partNo}?historyId=${selectedHistory.id}&t=${Date.now()}`}
              isLatest={selectedHistory.isLatest === 'Y'}
              partNo={partNo}
              isDeleted={isDeleted}
              toolbarActions={
                drawingType === 'DEV' && selectedHistory.isLatest === 'Y' && !isDeleted ? (
                  <Button 
                    variant="contained" 
                    color="warning" 
                    size="small" 
                    startIcon={<ArrowRightCircle size={16} />}
                    onClick={handlePromote}
                    sx={{ ml: 2, fontWeight: 'bold', borderRadius: '12px' }}
                  >
                    양산 도면으로 이관
                  </Button>
                ) : null
              }
            />
          ) : (
            <Box sx={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
              <Typography color="text.secondary">이력을 불러오는 중입니다...</Typography>
            </Box>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  )
}
