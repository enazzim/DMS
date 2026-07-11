import { useState, useCallback } from 'react'
import { 
  Dialog, DialogTitle, DialogContent, DialogActions, 
  Button, Typography, Box, TextField, Grid, IconButton,
  MenuItem, Chip
} from '@mui/material'
import { UploadCloud, X } from 'lucide-react'

interface DrawingUploadModalProps {
  open: boolean;
  onClose: () => void;
}

export default function DrawingUploadModal({ open, onClose }: DrawingUploadModalProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  
  // 파싱된 데이터 상태
  const [partNo, setPartNo] = useState('')
  const [partName, setPartName] = useState('')
  const [modelGroup, setModelGroup] = useState('')
  const [drawingType, setDrawingType] = useState('DEV')

  // 파일명 파싱 (예: A-1_로더_A-12_DEV.pdf)
  const parseFileName = (file: File) => {
    const fileName = file.name
    // 확장자를 제외한 정규식 파싱
    const regex = /^([^_]+)_([^_]+)_([^_]+)_(DEV|PROD)\.pdf$/i
    const match = fileName.match(regex)
    
    if (match) {
      setPartNo(match[1])
      setPartName(match[2])
      setModelGroup(match[3])
      setDrawingType(match[4].toUpperCase())
    } else {
      // 파싱 실패 시 초기화
      setPartNo('')
      setPartName('')
      setModelGroup('')
    }
  }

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
      const file = files[0]
      if (file.type === 'application/pdf') {
        setSelectedFile(file)
        parseFileName(file)
      } else {
        alert('PDF 파일만 업로드 가능합니다.')
      }
    }
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      setSelectedFile(files[0])
      parseFileName(files[0])
    }
  }

  const [isUploading, setIsUploading] = useState(false)

  const handleUpload = async () => {
    if (!selectedFile || !partNo) return

    setIsUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      
      const requestData = { partNo, partName, modelGroup, drawingType }
      formData.append('data', new Blob([JSON.stringify(requestData)], { type: 'application/json' }))

      const response = await fetch('/api/drawings/register', {
        method: 'POST',
        body: formData
      })

      if (response.ok) {
        alert('도면이 성공적으로 등록되었습니다.')
        handleClose()
        window.location.reload() // 리스트 갱신용 강제 리프레시
      } else {
        const errorData = await response.json().catch(() => ({}))
        alert(`등록 실패: ${errorData.error || errorData.message || '알 수 없는 오류'}`)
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
    setPartNo('')
    setPartName('')
    setModelGroup('')
    onClose()
  }

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 'bold', fontSize: '1.25rem' }}>
        신규 도면 등록
        <IconButton onClick={handleClose} size="small"><X /></IconButton>
      </DialogTitle>
      
      <DialogContent dividers>
        <Box 
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 240, // 드래그 공간 대폭 확보
            border: '2px dashed',
            borderColor: isDragging ? 'primary.main' : 'divider',
            borderRadius: 2,
            p: 4,
            textAlign: 'center',
            bgcolor: isDragging ? 'rgba(99, 102, 241, 0.1)' : 'background.paper',
            transition: 'all 0.2s',
            mb: 4, // 폼 필드와 겹치지 않도록 여백 증가
            cursor: 'pointer'
          }}
          component="label"
        >
          <input type="file" accept="application/pdf" hidden onChange={handleFileChange} />
          <UploadCloud size={64} color={isDragging ? '#6366f1' : '#64748b'} style={{ marginBottom: 16 }} />
          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
            이곳에 PDF 파일을 드래그 앤 드롭하세요
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, mb: 2 }}>
            파일명 규칙: [품번]_[품명]_[기종]_[DEV|PROD].pdf<br/>
            (예: A-1_로더_A-12_DEV.pdf)
          </Typography>

          {selectedFile && (
            <Chip 
              label={selectedFile.name} 
              color="primary" 
              variant="outlined"
              sx={{ mt: 1, fontSize: '1rem', py: 2 }} 
              onDelete={(e) => {
                e.preventDefault(); // 파일 선택 창 뜨는 것 방지
                setSelectedFile(null);
              }} 
            />
          )}
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
          <TextField fullWidth label="품번" value={partNo} onChange={(e) => setPartNo(e.target.value)} size="small" />
          <TextField fullWidth label="품명" value={partName} onChange={(e) => setPartName(e.target.value)} size="small" />
          <TextField fullWidth label="기종" value={modelGroup} onChange={(e) => setModelGroup(e.target.value)} size="small" />
          <TextField 
            fullWidth select label="구분" 
            value={drawingType} 
            onChange={(e) => setDrawingType(e.target.value)} 
            size="small"
          >
            <MenuItem value="DEV">개발품 (DEV)</MenuItem>
            <MenuItem value="PROD">양산품 (PROD)</MenuItem>
          </TextField>
        </Box>
      </DialogContent>
      
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={handleClose} color="inherit" disabled={isUploading}>취소</Button>
        <Button 
          variant="contained" 
          color="primary" 
          disabled={!selectedFile || !partNo || isUploading} 
          onClick={handleUpload}
        >
          {isUploading ? '등록 중...' : '등록하기'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
