package vn.edu.hsf302.pickleball.service.payment.gateway;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(ZaloPayProperties.class)
class ZaloPayConfiguration {
}
