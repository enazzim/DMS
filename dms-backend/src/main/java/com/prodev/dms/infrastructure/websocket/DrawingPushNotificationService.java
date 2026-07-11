package com.prodev.dms.infrastructure.websocket;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class DrawingPushNotificationService {

    private final SimpMessagingTemplate messagingTemplate;

    /**
     * 메이저 개정(MAJOR)이 발생했을 때 해당 품번을 구독 중인 현장 단말기들에게 강제 새로고침 명령을 보냅니다.
     */
    public void notifyMajorRevision(String partNo, Integer newMajorVersion) {
        log.info("📢 메이저 개정 발생! 현장 단말기 강제 리로드 알림 전송 - 품번: {}", partNo);
        
        Map<String, Object> payload = new HashMap<>();
        payload.put("type", "MAJOR_REVISION");
        payload.put("partNo", partNo);
        payload.put("newMajorVersion", newMajorVersion);
        payload.put("message", "도면이 개정되었습니다! 즉시 화면을 갱신합니다.");

        // /topic/drawings/A-1 과 같은 채널로 발송
        messagingTemplate.convertAndSend("/topic/drawings/" + partNo, payload);
    }
}
