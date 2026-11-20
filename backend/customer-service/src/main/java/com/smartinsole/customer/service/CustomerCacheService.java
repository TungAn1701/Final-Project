package com.smartinsole.customer.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.smartinsole.common.dto.CustomerDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.common.dto.GaitSessionDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Optional;

@Slf4j
@Service
public class CustomerCacheService {

    public static final String CUSTOMER_CACHE_PREFIX = "insole:cache:customer:";
    public static final String SESSION_CACHE_PREFIX = "insole:cache:session:";
    public static final String FOOTSTEP_QUEUE_KEY = "insole:queue:footsteps";
    public static final String TOKEN_BLACKLIST_PREFIX = "auth:blacklist:";

    public static final Duration CUSTOMER_TTL = Duration.ofMinutes(30);
    public static final Duration SESSION_TTL = Duration.ofMinutes(15);

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    @Autowired
    public CustomerCacheService(@Autowired(required = false) StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = new ObjectMapper()
                .registerModule(new JavaTimeModule())
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    }

    public Optional<CustomerDto> getCachedCustomer(String id) {
        if (redisTemplate == null || id == null || id.isBlank()) {
            return Optional.empty();
        }
        try {
            String json = redisTemplate.opsForValue().get(CUSTOMER_CACHE_PREFIX + id);
            if (json != null && !json.isBlank()) {
                return Optional.of(objectMapper.readValue(json, CustomerDto.class));
            }
        } catch (Exception e) {
            log.debug("Redis customer cache read skipped for {}: {}", id, e.getMessage());
        }
        return Optional.empty();
    }

    public void cacheCustomer(CustomerDto dto) {
        if (redisTemplate == null || dto == null || dto.getId() == null) {
            return;
        }
        try {
            String json = objectMapper.writeValueAsString(dto);
            redisTemplate.opsForValue().set(CUSTOMER_CACHE_PREFIX + dto.getId(), json, CUSTOMER_TTL);
        } catch (Exception e) {
            log.debug("Redis customer cache write skipped for {}: {}", dto.getId(), e.getMessage());
        }
    }

    public void evictCustomer(String id) {
        if (redisTemplate == null || id == null || id.isBlank()) {
            return;
        }
        try {
            redisTemplate.delete(CUSTOMER_CACHE_PREFIX + id);
        } catch (Exception e) {
            log.debug("Redis customer cache evict skipped for {}: {}", id, e.getMessage());
        }
    }

    public Optional<GaitSessionDto> getCachedSession(String id) {
        if (redisTemplate == null || id == null || id.isBlank()) {
            return Optional.empty();
        }
        try {
            String json = redisTemplate.opsForValue().get(SESSION_CACHE_PREFIX + id);
            if (json != null && !json.isBlank()) {
                return Optional.of(objectMapper.readValue(json, GaitSessionDto.class));
            }
        } catch (Exception e) {
            log.debug("Redis session cache read skipped for {}: {}", id, e.getMessage());
        }
        return Optional.empty();
    }

    public void cacheSession(GaitSessionDto dto) {
        if (redisTemplate == null || dto == null || dto.getId() == null) {
            return;
        }
        try {
            String json = objectMapper.writeValueAsString(dto);
            redisTemplate.opsForValue().set(SESSION_CACHE_PREFIX + dto.getId(), json, SESSION_TTL);
        } catch (Exception e) {
            log.debug("Redis session cache write skipped for {}: {}", dto.getId(), e.getMessage());
        }
    }

    public void evictSession(String id) {
        if (redisTemplate == null || id == null || id.isBlank()) {
            return;
        }
        try {
            redisTemplate.delete(SESSION_CACHE_PREFIX + id);
        } catch (Exception e) {
            log.debug("Redis session cache evict skipped for {}: {}", id, e.getMessage());
        }
    }

    public Optional<FootstepRawDataDto> pollQueuedFootstep() {
        if (redisTemplate == null) {
            return Optional.empty();
        }
        try {
            String json = redisTemplate.opsForList().rightPop(FOOTSTEP_QUEUE_KEY);
            if (json != null && !json.isBlank()) {
                return Optional.of(objectMapper.readValue(json, FootstepRawDataDto.class));
            }
        } catch (Exception e) {
            log.debug("Redis footstep queue poll skipped: {}", e.getMessage());
        }
        return Optional.empty();
    }

    public boolean isTokenBlacklisted(String token) {
        if (redisTemplate == null || token == null || token.isBlank()) {
            return false;
        }
        try {
            return Boolean.TRUE.equals(redisTemplate.hasKey(TOKEN_BLACKLIST_PREFIX + token));
        } catch (Exception e) {
            log.debug("Redis token blacklist check skipped: {}", e.getMessage());
            return false;
        }
    }
}
