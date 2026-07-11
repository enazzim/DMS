package com.prodev.dms.infrastructure.websocket;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        // 단일 서버용 내장 브로커 활성화 (클라이언트 구독용 prefix)
        config.enableSimpleBroker("/topic");
        // 클라이언트에서 서버로 보낼 때의 prefix
        config.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // 프론트엔드가 연결할 엔드포인트: /ws-dms
        registry.addEndpoint("/ws-dms")
                .setAllowedOriginPatterns("*") // 실무에서는 특정 도메인만 허용
                .withSockJS();
    }
}
