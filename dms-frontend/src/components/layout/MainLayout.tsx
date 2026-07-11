import { Box, AppBar, Toolbar, Typography, Container, IconButton } from '@mui/material'
import { Outlet } from 'react-router-dom'
import { Settings, Menu as MenuIcon } from 'lucide-react'

export default function MainLayout() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar 
        position="sticky" 
        elevation={0}
        sx={{ 
          backgroundColor: 'rgba(30, 41, 59, 0.8)', 
          backdropFilter: 'blur(12px)', // 글래스모피즘(Glassmorphism) 효과
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
        }}
      >
        <Toolbar>
          <IconButton edge="start" color="inherit" aria-label="menu" sx={{ mr: 2 }}>
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 700, letterSpacing: 1 }}>
            DMS PRO
          </Typography>
          <IconButton color="inherit">
            <Settings size={20} />
          </IconButton>
        </Toolbar>
      </AppBar>

      <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, md: 4 }, bgcolor: 'background.default' }}>
        <Container maxWidth="xl" disableGutters>
          {/* 하위 라우트(페이지) 렌더링 지점 */}
          <Outlet />
        </Container>
      </Box>
    </Box>
  )
}
