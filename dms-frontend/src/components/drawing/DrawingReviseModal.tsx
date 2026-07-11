import { useState, useCallback } from 'react'
import { 
  Dialog, DialogTitle, DialogContent, DialogActions, 
  Button, Typography, Box, TextField, IconButton, MenuItem, Chip
} from '@mui/material'
import { UploadCloud, X } from 'lucide-react'

interface DrawingReviseModalProps {
  open: boolean;
  onClose: () => void;
  partNo: string;
  currentMajor: number;
  currentMinor: number;
}

export default function DrawingReviseModal({ open, onClose, partNo, currentMajor, currentMinor }: DrawingReviseModalProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [changeType, setChangeType] = useState('MINOR')
  const [changeReason, setChangeReason] = useState('')
  const [isUploading, setIsUploading] = useState(false)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      if (files[0].type === 'application/pdf') {
        setSelectedFile(files[0])
      } else {
        alert('PDF 파일만 업로드 가능합니다.')
      }
    }
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) setSelectedFile(files[0])
  }

  const handleRevise = async () => {
    if (!selectedFile) return
    setIsUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      
      const requestData = { changeType, changeReason }
      formData.append('data', new Blob([JSON.stringify(requestData)], { type: 'application/json' }))

      const response = await fetch(`/api/drawings/${partNo}/revise`, {
        method: 'POST',
        body: formData
      })

      if (response.ok) {
        alert('도면이 개정되었습니다.')
        handleClose()
        window.location.reload()
      } else {
        const err = await response.json().catch(() => ({}))
        alert(`개정 실패: ${err.error || err.message || '알 수 없는 오류'}`)
      }
    } catch (error) {
      console.error(error)
      alert('네트워크 오류가 발생했습니다.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleClose = () => {
    if (isUploading) return
    setSelectedFile(null)
    setChangeReason('')
    setChangeType('MINOR')
    onClose()
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 'bold', fontSize: '1.25rem' }}>
        도면 개정 ({partNo})
        <IconButton onClick={handleClose} size="small"><X /></IconButton>
      </DialogTitle>
      
      <DialogContent dividers>
        <Box 
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          sx={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            minHeight: 180, border: '2px dashed', borderColor: isDragging ? 'primary.main' : 'divider',
            borderRadius: 2, p: 3, textAlign: 'center', mb: 3, cursor: 'pointer',
            bgcolor: isDragging ? 'rgba(99, 102, 241, 0.1)' : 'background.paper', transition: 'all 0.2s'
          }}
          component="label"
        >
          <input type="file" accept="application/pdf" hidden onChange={handleFileChange} />
          <UploadCloud size={48} color={isDragging ? '#6366f1' : '#64748b'} style={{ marginBottom: 12 }} />
          <Typography variant="body1" sx={{ fontWeight: 'bold' }}>새 리비전 PDF 파일 드롭</Typography>
          {selectedFile && (
            <Chip label={selectedFile.name} color="primary" variant="outlined" sx={{ mt: 2 }} onDelete={(e) => { e.preventDefault(); setSelectedFile(null); }} />
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField 
            select fullWidth label="개정 유형" value={changeType} 
            onChange={(e) => setChangeType(e.target.value)} size="small"
          >
            <MenuItem value="MINOR">
              마이너 개정 (V{currentMajor}.{currentMinor} ➔ V{currentMajor}.{currentMinor + 1})
            </MenuItem>
            <MenuItem value="MAJOR">
              메이저 개정 (V{currentMajor}.{currentMinor} ➔ V{currentMajor + 1}.0, 현장 강제 리로드)
            </MenuItem>
          </TextField>
          <TextField 
            fullWidth label="개정 사유" multiline rows={3} value={changeReason} 
            onChange={(e) => setChangeReason(e.target.value)} size="small"
          />
        </Box>
      </DialogContent>
      
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={handleClose} color="inherit" disabled={isUploading}>취소</Button>
        <Button variant="contained" color="primary" disabled={!selectedFile || !changeReason || isUploading} onClick={handleRevise}>
          {isUploading ? '개정 중...' : '개정하기'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
