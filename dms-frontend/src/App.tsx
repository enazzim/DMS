import React, { useState } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { DrawingUploadForm } from './components/DrawingUploadForm';
import { DrawingDetailView } from './components/DrawingDetailView';
import { DrawingListView } from './components/DrawingListView';
import { ApprovalSubmitView } from './components/ApprovalSubmitView';
import { ApprovalActionView } from './components/ApprovalActionView';
import { ApprovalListView } from './components/ApprovalListView';
import { GeneralDocUploadForm } from './components/GeneralDocUploadForm';
import { GeneralDocListView } from './components/GeneralDocListView';
import { SseMonitor } from './components/SseMonitor';

const MENU_TO_PATH: Record<string, string> = {
  dashboard: '/dashboard',
  'approval-submit': '/approval/submit',
  'approval-action': '/approval/action',
  'approval-list': '/approval/list',
  'doc-upload': '/doc/upload',
  'doc-list': '/doc/list',
  'drawing-list': '/drawing/list',
  'drawing-upload': '/drawing/upload',
  'drawing-detail': '/drawing/detail',
  'sse-monitor': '/sse/monitor',
};

const PATH_TO_MENU: Record<string, string> = {
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/approval/submit': 'approval-submit',
  '/approval/action': 'approval-action',
  '/approval/list': 'approval-list',
  '/doc/upload': 'doc-upload',
  '/doc/list': 'doc-list',
  '/drawing/list': 'drawing-list',
  '/drawing/upload': 'drawing-upload',
  '/drawing/detail': 'drawing-detail',
  '/sse/monitor': 'sse-monitor'
};

const getInitialStateFromUrl = () => {
  const pathname = window.location.pathname;
  const searchParams = new URLSearchParams(window.location.search);
  const menu = PATH_TO_MENU[pathname] || 'dashboard';
  
  let docId = 1;
  let editId: number | null = null;
  
  if (menu === 'drawing-detail') {
    const id = searchParams.get('id');
    if (id) docId = parseInt(id, 10);
  } else if (menu === 'drawing-upload') {
    const edit = searchParams.get('edit');
    if (edit) editId = parseInt(edit, 10);
  } else if (menu === 'doc-upload') {
    const edit = searchParams.get('edit');
    if (edit) editId = parseInt(edit, 10);
  }
  
  return { menu, docId, editId };
};

function App() {
  const initialState = getInitialStateFromUrl();
  const [activeMenu, setActiveMenu] = useState(initialState.menu);
  const [selectedDocId, setSelectedDocId] = useState<number>(initialState.docId);
  const [editingDocId, setEditingDocId] = useState<number | null>(initialState.editId);

  // 💡 브라우저 뒤로가기 / 앞으로가기 처리
  React.useEffect(() => {
    const handleUrlChange = () => {
      const pathname = window.location.pathname;
      const searchParams = new URLSearchParams(window.location.search);
      
      const menu = PATH_TO_MENU[pathname] || 'dashboard';
      setActiveMenu(menu);
      
      if (menu === 'drawing-detail') {
        const id = searchParams.get('id');
        if (id) {
          setSelectedDocId(parseInt(id, 10));
        }
      } else if (menu === 'drawing-upload') {
        const editId = searchParams.get('edit');
        if (editId) {
          setEditingDocId(parseInt(editId, 10));
        } else {
          setEditingDocId(null);
        }
      } else if (menu === 'doc-upload') {
        const editId = searchParams.get('edit');
        if (editId) {
          setEditingDocId(parseInt(editId, 10));
        } else {
          setEditingDocId(null);
        }
      }
    };

    window.addEventListener('popstate', handleUrlChange);
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
    };
  }, []);

  // 💡 상태 변경 시 URL 주소창 갱신
  React.useEffect(() => {
    const basePath = MENU_TO_PATH[activeMenu] || '/dashboard';
    let fullPath = basePath;
    
    if (activeMenu === 'drawing-detail') {
      fullPath = `${basePath}?id=${selectedDocId}`;
    } else if (activeMenu === 'drawing-upload' && editingDocId !== null) {
      fullPath = `${basePath}?edit=${editingDocId}`;
    } else if (activeMenu === 'doc-upload' && editingDocId !== null) {
      fullPath = `${basePath}?edit=${editingDocId}`;
    }
    
    if (window.location.pathname + window.location.search !== fullPath) {
      window.history.pushState(null, '', fullPath);
    }
  }, [activeMenu, selectedDocId, editingDocId]);

  const handleNavigateToDetail = (docId: number) => {
    setSelectedDocId(docId);
    setActiveMenu('drawing-detail');
  };

  const handleNavigateToUpload = () => {
    setEditingDocId(null);
    setActiveMenu('drawing-upload');
  };

  const handleEditDocument = (docId: number) => {
    setEditingDocId(docId);
    setActiveMenu('drawing-upload');
  };

  const handleEditGeneralDocument = (docId: number) => {
    setEditingDocId(docId);
    setActiveMenu('doc-upload');
  };

  const handleSelectMenu = (menuKey: string) => {
    if (menuKey === 'drawing-upload' || menuKey === 'doc-upload') {
      setEditingDocId(null);
    }
    setActiveMenu(menuKey);
  };

  const containerStyle: React.CSSProperties = {
    width: '100%',
    padding: '24px',
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
  };

  const renderContent = () => {
    switch (activeMenu) {
      case 'dashboard':
        return <Dashboard />;
      case 'approval-submit':
        return (
          <div style={containerStyle}>
            <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: '#0f172a', marginBottom: '16px' }}>결재선 지정 & 상신</h2>
            <ApprovalSubmitView />
          </div>
        );
      case 'approval-action':
        return (
          <div style={containerStyle}>
            <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: '#0f172a', marginBottom: '16px' }}>결재 심사 (승인/반려)</h2>
            <ApprovalActionView />
          </div>
        );
      case 'approval-list':
        return (
          <div style={containerStyle}>
            <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: '#0f172a', marginBottom: '16px' }}>결재 진행 문서함</h2>
            <ApprovalListView />
          </div>
        );
      case 'doc-upload':
        return (
          <GeneralDocUploadForm
            onSuccessNavigate={handleNavigateToDetail}
            editDocumentId={editingDocId}
          />
        );
      case 'doc-list':
        return (
          <div style={containerStyle}>
            <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: '#0f172a', marginBottom: '16px' }}>일반 문서 대장 조회</h2>
            <GeneralDocListView
              onEditDocument={handleEditGeneralDocument}
            />
          </div>
        );
      case 'drawing-list':
        return (
          <DrawingListView
            onSelectDocument={handleNavigateToDetail}
            onNavigateUpload={handleNavigateToUpload}
            onEditDocument={handleEditDocument}
          />
        );
      case 'drawing-upload':
        return (
          <DrawingUploadForm
            onSuccessNavigate={handleNavigateToDetail}
            editDocumentId={editingDocId}
          />
        );
      case 'drawing-detail':
        return <DrawingDetailView documentId={selectedDocId} />;
      case 'sse-monitor':
        return (
          <div style={containerStyle}>
            <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: '#0f172a', marginBottom: '16px' }}>현장 단말 SSE 실시간 모니터링</h2>
            <SseMonitor />
          </div>
        );
      default:
        return <Dashboard />;
    }
  };

  const searchParams = new URLSearchParams(window.location.search);
  const isPopup = searchParams.get('popup') === 'true';

  if (isPopup) {
    return (
      <div style={{ padding: '24px', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
        {renderContent()}
      </div>
    );
  }

  return (
    <Layout activeMenu={activeMenu} onSelectMenu={handleSelectMenu}>
      {renderContent()}
    </Layout>
  );
}

export default App;
