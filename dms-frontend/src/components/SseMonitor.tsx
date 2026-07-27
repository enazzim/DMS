import React, { useState, useEffect, useRef } from 'react';

interface SseEventLog {
  id: string;
  timestamp: string;
  eventType: string;
  message: string;
}

export const SseMonitor: React.FC = () => {
  const [logs, setLogs] = useState<SseEventLog[]>([]);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [showReloadAlert, setShowReloadAlert] = useState<boolean>(false);
  const [reloadMsg, setReloadMsg] = useState<string>('');
  const logEndRef = useRef<HTMLDivElement>(null);

  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth <= 768 : false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    // SSE 구독 연계 (Vite 개발 프록시 또는 백엔드 포트 직접 호출 대비 폴백 적용)
    const sseUrl = '/api/approval/sse/subscribe';
    console.log('[SSE] Connecting to:', sseUrl);
    
    const eventSource = new EventSource(sseUrl);

    eventSource.onopen = () => {
      setIsConnected(true);
      addLog('SYSTEM', '실시간 SSE 모니터링 세션이 성공적으로 연결되었습니다.');
    };

    eventSource.onerror = (err) => {
      console.error('[SSE] Connection error:', err);
      setIsConnected(false);
      addLog('SYSTEM_ERROR', 'SSE 연결이 끊어졌습니다. 자동 재연결을 시도합니다.');
    };

    // 1. 연결 완료 이벤트 수신
    eventSource.addEventListener('CONNECT', (e: any) => {
      addLog('CONNECT', e.data);
    });

    // 2. 도면/문서 상신 수신
    eventSource.addEventListener('DOCUMENT_SUBMITTED', (e: any) => {
      addLog('SUBMIT', e.data);
    });

    // 3. 결재 단계 전환 수신
    eventSource.addEventListener('STEP_TRANSITION', (e: any) => {
      addLog('TRANSITION', e.data);
    });

    // 4. 강제 화면 리로드 제어 수신 (핵심 시나리오 체감 데모)
    eventSource.addEventListener('FORCE_RELOAD', (e: any) => {
      addLog('FORCE_RELOAD', e.data);
      setReloadMsg(e.data);
      setShowReloadAlert(true);
      
      // 3초 후 강제 리로드 얼럿 창 닫기
      setTimeout(() => {
        setShowReloadAlert(false);
      }, 4000);
    });

    // 5. 결재 반려 수신
    eventSource.addEventListener('DOCUMENT_REJECTED', (e: any) => {
      addLog('REJECT', e.data);
    });

    // 6. 결재 회수 수신
    eventSource.addEventListener('DOCUMENT_RECALLED', (e: any) => {
      addLog('RECALL', e.data);
    });

    return () => {
      eventSource.close();
      console.log('[SSE] Connection closed.');
    };
  }, []);

  useEffect(() => {
    // 로그 누적 시 스크롤을 항상 최하단으로 부드럽게 밀어줌
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const addLog = (type: string, msg: string) => {
    const newLog: SseEventLog = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toLocaleTimeString(),
      eventType: type,
      message: msg,
    };
    setLogs((prev) => [...prev, newLog]);
  };

  const getBadgeStyle = (type: string): React.CSSProperties => {
    const base: React.CSSProperties = {
      padding: '4px 8px',
      borderRadius: '6px',
      fontSize: '11px',
      fontWeight: '700',
      display: 'inline-block',
      textAlign: 'center',
      whiteSpace: 'nowrap',
    };

    switch (type) {
      case 'SYSTEM':
        return { ...base, backgroundColor: '#f1f5f9', color: '#475569' };
      case 'SYSTEM_ERROR':
        return { ...base, backgroundColor: '#fef2f2', color: '#ef4444' };
      case 'CONNECT':
        return { ...base, backgroundColor: '#ecfdf5', color: '#059669' };
      case 'SUBMIT':
        return { ...base, backgroundColor: '#eff6ff', color: '#2563eb' };
      case 'TRANSITION':
        return { ...base, backgroundColor: '#fef3c7', color: '#d97706' };
      case 'FORCE_RELOAD':
        return { ...base, backgroundColor: '#f5f3ff', color: '#7c3aed', animation: 'pulse 1.5s infinite' };
      case 'REJECT':
        return { ...base, backgroundColor: '#fff5f5', color: '#e53e3e' };
      case 'RECALL':
        return { ...base, backgroundColor: '#fff7ed', color: '#c2410c' };
      default:
        return { ...base, backgroundColor: '#f1f5f9', color: '#475569' };
    }
  };

  const clearLogs = () => {
    setLogs([]);
    addLog('SYSTEM', '대시보드 로그 기록이 초기화되었습니다.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', position: 'relative' }}>
      
      {/* 🚨 FORCE_RELOAD 수신 시 노출할 실시간 공정 강제 제어 팝업 오버레이 */}
      {showReloadAlert && (
        <div style={{
          position: 'fixed',
          top: '80px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: '#7c3aed',
          color: '#ffffff',
          padding: '16px 28px',
          borderRadius: '12px',
          boxShadow: '0 10px 25px -5px rgba(124, 58, 237, 0.4)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          border: '2px solid #ffffff',
          fontWeight: '700',
          fontSize: '15px',
          animation: 'bounceIn 0.5s ease-out'
        }}>
          <span style={{ fontSize: '22px' }}>📟</span>
          <div>
            <div style={{ fontSize: '11px', opacity: 0.8, textTransform: 'uppercase' }}>Remote Command Intercepted</div>
            <div>{reloadMsg}</div>
          </div>
        </div>
      )}

      {/* SSE 연결 상태 모니터 링 헤더 */}
      <div style={{
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        justifyContent: 'space-between',
        alignItems: isMobile ? 'flex-start' : 'center',
        backgroundColor: '#ffffff',
        padding: '16px 20px',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: isConnected ? '#22c55e' : '#ef4444',
            boxShadow: isConnected ? '0 0 8px #22c55e' : '0 0 8px #ef4444'
          }} />
          <span style={{ fontSize: '14px', fontWeight: '700', color: '#334155' }}>
            {isConnected ? '원격 단말 SSE 스트림 정상 바인딩 중' : 'SSE 세션 대기 중...'}
          </span>
        </div>
        <button
          onClick={clearLogs}
          style={{
            padding: '8px 16px',
            backgroundColor: '#f1f5f9',
            color: '#475569',
            border: 'none',
            borderRadius: '8px',
            fontSize: '12.5px',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'background 0.2s'
          }}
        >
          🧹 화면 로그 지우기
        </button>
      </div>

      {/* 타임라인 로그 테이블 콘솔 */}
      <div style={{
        backgroundColor: '#0f172a',
        borderRadius: '12px',
        padding: '20px',
        border: '1px solid #1e293b',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        height: '420px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '12px', borderBottom: '1px solid #1e293b', paddingBottom: '8px', fontWeight: '600' }}>
          <span>💻 SSE 실시간 터미널 콘솔 로그 수신반</span>
          <span>SYSTEM ACTIVE</span>
        </div>
        
        {/* 로그 콘솔 스크롤 뷰 */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px' }}>
          {logs.length === 0 ? (
            <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', color: '#475569', fontSize: '13px', fontStyle: 'italic' }}>
              수신 대기 중... 결재 프로세스(상신/결재/승인/반려/회수) 발생 시 알림이 실시간으로 여기에 노출됩니다.
            </div>
          ) : (
            logs.map((log) => (
              <div 
                key={log.id} 
                style={{ 
                  display: 'flex', 
                  flexDirection: isMobile ? 'column' : 'row',
                  alignItems: isMobile ? 'flex-start' : 'center', 
                  gap: isMobile ? '4px' : '16px', 
                  backgroundColor: '#1e293b', 
                  padding: '10px 14px', 
                  borderRadius: '8px',
                  borderLeft: `4px solid ${
                    log.eventType === 'SYSTEM_ERROR' || log.eventType === 'REJECT' ? '#ef4444' :
                    log.eventType === 'CONNECT' || log.eventType === 'SUBMIT' ? '#3b82f6' :
                    log.eventType === 'FORCE_RELOAD' ? '#a855f7' : '#64748b'
                  }`,
                  fontSize: '13px',
                  color: '#e2e8f0',
                  lineHeight: '1.4'
                }}
              >
                <span style={{ color: '#64748b', fontSize: '11px', fontFamily: 'monospace', minWidth: '70px' }}>[{log.timestamp}]</span>
                <span style={{ minWidth: '95px' }}>{getBadgeStyle && <span style={getBadgeStyle(log.eventType)}>{log.eventType}</span>}</span>
                <span style={{ flex: 1, fontWeight: '500' }}>{log.message}</span>
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>
      </div>
    </div>
  );
};
