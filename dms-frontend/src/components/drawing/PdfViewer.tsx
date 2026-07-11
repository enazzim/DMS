import { Box, Typography, IconButton, CircularProgress } from '@mui/material'
import { ZoomIn, ZoomOut, Maximize, ShieldAlert, Download } from 'lucide-react'
import { useState, useRef } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfViewerProps {
  pdfUrl: string;
  isLatest: boolean;
  partNo: string;
  toolbarActions?: React.ReactNode;
  isDeleted?: boolean;
}

export default function PdfViewer({ pdfUrl, isLatest, partNo, toolbarActions, isDeleted }: PdfViewerProps) {
  const [zoom, setZoom] = useState(100)
  const [numPages, setNumPages] = useState<number>()
  const viewerRef = useRef<HTMLDivElement>(null)

  function onDocumentLoadSuccess({ numPages }: { numPages: number }): void {
    setNumPages(numPages);
  }

  // 보안 조치: 우클릭 방지 및 드래그 방지
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
  }

  const handleDownload = async () => {
    try {
      const response = await fetch(pdfUrl);
      if (!response.ok) throw new Error('Network response was not ok');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${partNo}.pdf`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
    } catch (error) {
      console.error('PDF 다운로드 실패:', error);
      alert('다운로드 중 오류가 발생했습니다.');
    }
  }

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      viewerRef.current?.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen mode: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  }

  return (
    <Box 
      ref={viewerRef}
      sx={{ 
        position: 'relative', 
        width: '100%', 
        height: '600px', 
        backgroundColor: '#1e293b', 
        borderRadius: 2,
        overflow: 'hidden',
        userSelect: 'none', // 텍스트 복사 방지
        border: '1px solid rgba(255, 255, 255, 0.1)'
      }}
      onContextMenu={handleContextMenu}
    >
      {/* 상단 툴바 (다운로드 버튼 고의 누락) */}
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        p: 1.5, 
        bgcolor: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(4px)',
        position: 'absolute',
        top: 0, left: 0, right: 0,
        zIndex: 10,
        alignItems: 'center'
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Typography variant="body2" sx={{ fontWeight: 'bold', color: 'white', display: 'flex', alignItems: 'center' }}>
            {partNo} 도면 뷰어 (보안 모드)
          </Typography>
          {toolbarActions}
        </Box>
        <Box>
          <IconButton size="small" sx={{ color: 'white' }} onClick={() => setZoom(z => Math.max(50, z - 10))}><ZoomOut size={18} /></IconButton>
          <Typography component="span" sx={{ color: 'white', mx: 1, fontSize: '0.875rem' }}>{zoom}%</Typography>
          <IconButton size="small" sx={{ color: 'white' }} onClick={() => setZoom(z => Math.min(200, z + 10))}><ZoomIn size={18} /></IconButton>
          <IconButton size="small" sx={{ color: 'white', ml: 1 }} onClick={handleFullscreen} title="전체 화면"><Maximize size={18} /></IconButton>
          <IconButton size="small" sx={{ color: 'white', ml: 1 }} onClick={handleDownload} title="PDF 다운로드"><Download size={18} /></IconButton>
        </Box>
      </Box>

      {/* 실제 PDF 렌더링 영역 */}
      <Box sx={{ 
        width: '100%', 
        height: '100%', 
        display: 'flex', 
        flexDirection: 'column',
        alignItems: 'center', 
        overflowY: 'auto',
        overflowX: 'hidden',
        pt: 6, // 툴바 공간
        pb: 2
      }}>
        <Document
          file={pdfUrl}
          onLoadSuccess={onDocumentLoadSuccess}
          loading={<CircularProgress sx={{ color: 'white' }} />}
          error={<Typography color="error">PDF를 불러오지 못했습니다.</Typography>}
        >
          {Array.from(new Array(numPages), (el, index) => (
            <Box key={`page_${index + 1}`} sx={{ 
              mb: 2, 
              boxShadow: 3, 
              transition: 'transform 0.2s ease-out',
              transform: `scale(${zoom / 100})`,
              transformOrigin: 'top center'
            }}>
              <Page 
                pageNumber={index + 1} 
                renderTextLayer={false} 
                renderAnnotationLayer={false} 
                width={800}
              />
            </Box>
          ))}
        </Document>
      </Box>
    </Box>
  )
}
