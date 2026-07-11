import { useEffect, useState } from 'react';
import { Client } from '@stomp/stompjs';
// @ts-ignore
import SockJS from 'sockjs-client';

interface RevisionPayload {
  type: string;
  partNo: string;
  newMajorVersion: number;
  message: string;
}

export function useDrawingWebSocket(partNo: string) {
  const [isRevisionAlertOpen, setIsRevisionAlertOpen] = useState(false);
  const [revisionData, setRevisionData] = useState<RevisionPayload | null>(null);

  useEffect(() => {
    if (!partNo) return;

    // SockJS와 STOMP 클라이언트 초기화
    const client = new Client({
      webSocketFactory: () => new SockJS('http://localhost:8080/ws-dms'),
      reconnectDelay: 5000,
      onConnect: () => {
        console.log(`📡 WebSocket 연결 성공: ${partNo} 구독 시작`);
        
        // 해당 품번에 대한 채널 구독
        client.subscribe(`/topic/drawings/${partNo}`, (message) => {
          if (message.body) {
            const payload: RevisionPayload = JSON.parse(message.body);
            
            if (payload.type === 'MAJOR_REVISION') {
              // 메이저 개정 알림 수신 시
              setRevisionData(payload);
              setIsRevisionAlertOpen(true);
              
              // 알림 사운드 재생 (옵션)
              try {
                const audio = new Audio('/alert.mp3');
                audio.play().catch(e => console.log('오디오 재생 권한 필요'));
              } catch (e) {}
            }
          }
        });
      },
      onStompError: (frame) => {
        console.error('STOMP Error:', frame.headers['message']);
      },
    });

    client.activate();

    // 컴포넌트 언마운트 시 구독 해제 및 연결 종료
    return () => {
      client.deactivate();
    };
  }, [partNo]);

  // 강제 새로고침 실행 함수
  const forceReload = () => {
    setIsRevisionAlertOpen(false);
    window.location.reload();
  };

  return {
    isRevisionAlertOpen,
    revisionData,
    forceReload
  };
}
