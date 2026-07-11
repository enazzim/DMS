import { useState, useEffect } from 'react'
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, Box, Typography, Alert, CircularProgress
} from '@mui/material'

interface DrawingInfoEditModalProps {
  open: boolean;
  onClose: () => void;
  drawingId: string;
  initialPartNo: string;
  initialPartName: string;
  initialModelGroup: string;
  onSuccess: () => void;
}

export default function DrawingInfoEditModal({ open, onClose, drawingId, initialPartNo, initialPartName, initialModelGroup, onSuccess }: DrawingInfoEditModalProps) {
  const [partNo, setPartNo] = useState(initialPartNo)
  const [partName, setPartName] = useState(initialPartName)
  const [modelGroup, setModelGroup] = useState(initialModelGroup)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 모달이 열릴 때마다 초기값 세팅
  useEffect(() => {
    if (open) {
      setPartNo(initialPartNo);
      setPartName(initialPartName);
      setModelGroup(initialModelGroup);
      setError(null);
    }
  }, [open, initialPartNo, initialPartName, initialModelGroup]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!partNo.trim() || !partName.trim() || !modelGroup.trim()) {
      setError('모든 필수 정보를 입력해주세요.')
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch(`/api/drawings/${drawingId}/info`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ partNo, partName, modelGroup })
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || '정보 수정 중 오류가 발생했습니다.');
      }

      alert('도면 정보가 성공적으로 수정되었습니다.');
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={!isLoading ? onClose : undefined} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 'bold', pb: 1 }}>
        도면 정보 수정
      </DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 3 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <Typography variant="body2" color="text.secondary">
            도면 파일(버전 이력)은 그대로 유지되며, 기본 메타 정보만 수정합니다.
          </Typography>

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>품번 (Part Number) *</Typography>
            <TextField
              fullWidth
              variant="outlined"
              size="small"
              value={partNo}
              onChange={(e) => setPartNo(e.target.value)}
              disabled={isLoading}
            />
          </Box>
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>품명 (Part Name) *</Typography>
            <TextField
              fullWidth
              variant="outlined"
              size="small"
              value={partName}
              onChange={(e) => setPartName(e.target.value)}
              disabled={isLoading}
            />
          </Box>
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>기종 (Model Group) *</Typography>
            <TextField
              fullWidth
              variant="outlined"
              size="small"
              value={modelGroup}
              onChange={(e) => setModelGroup(e.target.value)}
              disabled={isLoading}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={onClose} color="inherit" disabled={isLoading}>
            취소
          </Button>
          <Button 
            type="submit" 
            variant="contained" 
            color="primary"
            disabled={isLoading || !partNo || !partName || !modelGroup}
            startIcon={isLoading ? <CircularProgress size={20} color="inherit" /> : null}
          >
            저장
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
