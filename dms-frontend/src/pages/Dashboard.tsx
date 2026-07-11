import { useState } from 'react'
import {
  Box, Typography, Tabs, Tab, Button,
  Card, CardContent, CardActions, Chip,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
  useTheme, useMediaQuery, IconButton, CircularProgress, TextField
} from '@mui/material'
import { Plus, Edit, Eye, Trash2, RotateCcw, FileUp } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import DrawingUploadModal from '../components/drawing/DrawingUploadModal'
import DrawingReviseModal from '../components/drawing/DrawingReviseModal'
import DrawingViewerModal from '../components/drawing/DrawingViewerModal'
import DrawingInfoEditModal from '../components/drawing/DrawingInfoEditModal'

// 임시 도면 데이터 타입
interface Drawing {
  id: string;
  partNo: string;
  partName: string;
  modelGroup: string;
  majorVersion: number;
  minorVersion: number;
  updatedAt: string;
  drawingType: 'DEV' | 'PROD';
}

export default function Dashboard() {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const [tabValue, setTabValue] = useState(0)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [viewingDrawing, setViewingDrawing] = useState<{ id: string, partNo: string, type: 'DEV' | 'PROD' } | null>(null)
  const [revisingDrawing, setRevisingDrawing] = useState<{ partNo: string, majorVersion: number, minorVersion: number } | null>(null)
  const [editingDrawing, setEditingDrawing] = useState<{ id: string, partNo: string, partName: string, modelGroup: string } | null>(null)

  // 검색 필터 상태
  const [isDateFocused, setIsDateFocused] = useState(false)
  const [searchPartNo, setSearchPartNo] = useState('')
  const [searchModelGroup, setSearchModelGroup] = useState('')
  const [searchDate, setSearchDate] = useState('')

  const handleDelete = async (partNo: string) => {
    if (!window.confirm(`[${partNo}] 도면을 정말 삭제하시겠습니까?\n(논리 삭제 처리되며 삭제 내역에서 확인 가능합니다)`)) return;
    try {
      const res = await fetch(`/api/drawings/${partNo}`, { method: 'DELETE' })
      if (res.ok) {
        alert('삭제되었습니다.')
        window.location.reload()
      } else {
        alert('삭제에 실패했습니다.')
      }
    } catch (e) {
      alert('네트워크 오류가 발생했습니다.')
    }
  }

  const handleRestore = async (id: string, partNo: string) => {
    if (!window.confirm(`[${partNo}] 도면을 다시 복구하시겠습니까?`)) return;
    try {
      const res = await fetch(`/api/drawings/${id}/restore`, { method: 'POST' })
      if (res.ok) {
        alert('도면이 복구되었습니다.');
        window.location.reload();
      } else {
        const errorData = await res.json().catch(() => ({}));
        alert(errorData.error || '복구에 실패했습니다.');
      }
    } catch (e) {
      alert('네트워크 오류가 발생했습니다.')
    }
  }

  const handleHardDelete = async (id: string, partNo: string) => {
    if (!window.confirm(`[${partNo}] 도면을 정말 영구 삭제하시겠습니까?\n관련된 모든 이력과 PDF 파일이 물리적으로 삭제되며 절대 복구할 수 없습니다.`)) return;
    try {
      const res = await fetch(`/api/drawings/${id}/hard`, { method: 'DELETE' })
      if (res.ok) {
        alert('도면이 영구 삭제되었습니다.')
        window.location.reload()
      } else {
        const errorData = await res.json().catch(() => ({}));
        alert(errorData.error || '영구 삭제에 실패했습니다.')
      }
    } catch (e) {
      alert('네트워크 오류가 발생했습니다.')
    }
  }

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue)
  }

  // React Query를 통한 실데이터 패칭 (활성 도면)
  const { data: drawings = [], isLoading, isError } = useQuery<Drawing[]>({
    queryKey: ['drawings'],
    queryFn: async () => {
      const response = await fetch('/api/drawings')
      if (!response.ok) throw new Error('도면 목록을 불러오는데 실패했습니다.')
      return response.json()
    }
  })

  // 삭제된 도면 리스트 패칭
  const { data: deletedDrawings = [] } = useQuery<Drawing[]>({
    queryKey: ['deletedDrawings'],
    queryFn: async () => {
      const response = await fetch('/api/drawings/deleted')
      if (!response.ok) return []
      return response.json()
    }
  })

  // 탭 상태 및 검색 필터에 따라 필터링 (삭제 내역 탭에서도 동일한 검색 필터가 동작하도록 통합)
  const currentData = tabValue === 2 ? deletedDrawings : drawings;
  const filteredDrawings = currentData.filter(d => {
    const matchType = tabValue === 0 ? d.drawingType === 'DEV' : (tabValue === 1 ? d.drawingType === 'PROD' : true);
    const matchPartNo = d.partNo.toLowerCase().includes(searchPartNo.toLowerCase());
    const matchModelGroup = d.modelGroup.toLowerCase().includes(searchModelGroup.toLowerCase());
    const matchDate = searchDate ? d.updatedAt.startsWith(searchDate) : true;
    return matchType && matchPartNo && matchModelGroup && matchDate;
  })

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  if (isError) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="error">데이터를 불러오지 못했습니다.</Typography>
      </Box>
    )
  }

  return (
    <Box sx={{ width: '100%', animation: 'fadeIn 0.5s ease-out' }}>
      {/* 상단 컨트롤 영역 */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, color: 'text.primary' }}>
          도면 관리 현황
        </Typography>
        <Button
          variant="contained"
          color="primary"
          startIcon={<Plus size={18} />}
          sx={{ borderRadius: '20px', px: 3, py: 1 }}
          onClick={() => setIsModalOpen(true)}
        >
          도면 등록
        </Button>
      </Box>

      {/* 검색 필터 영역 */}
      <Box sx={{ display: 'flex', gap: 3, mb: 3, flexWrap: 'wrap', alignItems: 'center', p: 2, bgcolor: 'rgba(255,255,255,0.02)', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 'bold', color: 'text.secondary', minWidth: 60 }}>품번 검색</Typography>
          <TextField
            variant="outlined"
            size="small"
            placeholder="예: A-1"
            value={searchPartNo}
            onChange={(e) => setSearchPartNo(e.target.value)}
            sx={{ width: 160, bgcolor: 'background.paper' }}
          />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 'bold', color: 'text.secondary', minWidth: 60 }}>기종 검색</Typography>
          <TextField
            variant="outlined"
            size="small"
            placeholder="예: 로더"
            value={searchModelGroup}
            onChange={(e) => setSearchModelGroup(e.target.value)}
            sx={{ width: 160, bgcolor: 'background.paper' }}
          />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 'bold', color: 'text.secondary', minWidth: 70 }}>등록일 검색</Typography>
          <TextField
            type="date"
            variant="outlined"
            size="small"
            value={searchDate}
            onChange={(e) => setSearchDate(e.target.value)}
            sx={{ width: 160, bgcolor: 'background.paper' }}
          />
        </Box>
      </Box>

      {/* 업로드 모달 */}
      <DrawingUploadModal open={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* 개정 모달 */}
      {revisingDrawing && (
        <DrawingReviseModal
          open={!!revisingDrawing}
          onClose={() => setRevisingDrawing(null)}
          partNo={revisingDrawing.partNo}
          currentMajor={revisingDrawing.majorVersion}
          currentMinor={revisingDrawing.minorVersion}
        />
      )}

      {/* 정보 수정 모달 */}
      {editingDrawing && (
        <DrawingInfoEditModal
          open={!!editingDrawing}
          onClose={() => setEditingDrawing(null)}
          drawingId={editingDrawing.id}
          initialPartNo={editingDrawing.partNo}
          initialPartName={editingDrawing.partName}
          initialModelGroup={editingDrawing.modelGroup}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}

      {/* 듀얼 레이아웃 뷰어 모달 */}
      {viewingDrawing && (
        <DrawingViewerModal
          open={!!viewingDrawing}
          onClose={() => setViewingDrawing(null)}
          masterId={viewingDrawing.id}
          partNo={viewingDrawing.partNo}
          drawingType={viewingDrawing.type}
          isDeleted={tabValue === 2}
        />
      )}

      {/* 탭 영역 */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={handleTabChange} indicatorColor="primary" textColor="primary">
          <Tab label="개발품 도면" sx={{ fontWeight: 600, fontSize: '1rem' }} />
          <Tab label="양산품 도면" sx={{ fontWeight: 600, fontSize: '1rem' }} />
          <Tab label="삭제 내역 (휴지통)" sx={{ fontWeight: 600, fontSize: '1rem', color: 'error.main' }} />
        </Tabs>
      </Box>

      {/* 리스트 영역 (반응형) */}
      {isMobile ? (
        // 모바일: 카드 레이아웃
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {filteredDrawings.map((row) => (
            <Card key={row.id} sx={{ backgroundColor: 'background.paper', borderRadius: 3 }}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="h6" sx={{ fontWeight: 'bold' }}>{row.partNo}</Typography>
                  <Chip label={`V${row.majorVersion}.${row.minorVersion}`} color="success" size="small" />
                </Box>
                <Typography color="text.secondary" sx={{ mb: 1 }}>{row.partName} | {row.modelGroup}</Typography>
                <Typography variant="caption" color="text.secondary">최근 등록일: {row.updatedAt}</Typography>
              </CardContent>
              <CardActions sx={{ justifyContent: 'flex-end', p: 2, pt: 0 }}>
                {tabValue !== 2 && <IconButton color="warning" title="정보 수정" onClick={() => setEditingDrawing({ id: row.id, partNo: row.partNo, partName: row.partName, modelGroup: row.modelGroup })}><Edit size={20} /></IconButton>}
                {tabValue !== 2 && <IconButton color="primary" title="도면 개정(새 버전 업로드)" onClick={() => setRevisingDrawing({ partNo: row.partNo, majorVersion: row.majorVersion, minorVersion: row.minorVersion })}><FileUp size={20} /></IconButton>}
                <IconButton color="info" title="도면 열람" onClick={() => setViewingDrawing({ id: row.id, partNo: row.partNo, type: row.drawingType })}><Eye size={20} /></IconButton>
                {tabValue === 2 && <IconButton color="success" title="도면 복구" onClick={() => handleRestore(row.id, row.partNo)}><RotateCcw size={20} /></IconButton>}
                {tabValue === 2 && <IconButton color="error" title="완전 삭제(물리적 삭제)" onClick={() => handleHardDelete(row.id, row.partNo)}><Trash2 size={20} /></IconButton>}
                {tabValue !== 2 && <IconButton color="error" title="도면 삭제" onClick={() => handleDelete(row.partNo)}><Trash2 size={20} /></IconButton>}
              </CardActions>
            </Card>
          ))}
        </Box>
      ) : (
        // PC: 테이블 레이아웃
        <TableContainer component={Paper} sx={{ backgroundColor: 'background.paper', borderRadius: 3, overflow: 'hidden' }}>
          <Table>
            <TableHead sx={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold' }}>품번</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>품명</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>기종</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>버전</TableCell>
                <TableCell sx={{ fontWeight: 'bold' }}>최근 등록일</TableCell>
                <TableCell align="center" sx={{ fontWeight: 'bold' }}>관리</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredDrawings.map((row) => (
                <TableRow key={row.id} hover sx={{ transition: 'all 0.2s' }}>
                  <TableCell sx={{ fontWeight: 600 }}>{row.partNo}</TableCell>
                  <TableCell>{row.partName}</TableCell>
                  <TableCell>{row.modelGroup}</TableCell>
                  <TableCell>
                    <Chip label={`V${row.majorVersion}.${row.minorVersion}`} color="success" size="small" sx={{ fontWeight: 'bold' }} />
                  </TableCell>
                  <TableCell>{row.updatedAt}</TableCell>
                  <TableCell align="center">
                    {tabValue !== 2 && <IconButton color="warning" size="small" sx={{ mr: 1 }} title="정보 수정" onClick={() => setEditingDrawing({ id: row.id, partNo: row.partNo, partName: row.partName, modelGroup: row.modelGroup })}><Edit size={18} /></IconButton>}
                    {tabValue !== 2 && <IconButton color="primary" size="small" sx={{ mr: 1 }} title="도면 개정(새 버전 업로드)" onClick={() => setRevisingDrawing({ partNo: row.partNo, majorVersion: row.majorVersion, minorVersion: row.minorVersion })}><FileUp size={18} /></IconButton>}
                    <IconButton color="info" size="small" sx={{ mr: 1 }} title="도면 열람" onClick={() => setViewingDrawing({ id: row.id, partNo: row.partNo, type: row.drawingType })}><Eye size={18} /></IconButton>
                    {tabValue === 2 && <IconButton color="success" size="small" title="도면 복구" onClick={() => handleRestore(row.id, row.partNo)}><RotateCcw size={18} /></IconButton>}
                    {tabValue === 2 && <IconButton color="error" size="small" title="완전 삭제(물리적 삭제)" onClick={() => handleHardDelete(row.id, row.partNo)}><Trash2 size={18} /></IconButton>}
                    {tabValue !== 2 && <IconButton color="error" size="small" title="도면 삭제" onClick={() => handleDelete(row.partNo)}><Trash2 size={18} /></IconButton>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  )
}
