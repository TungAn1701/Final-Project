package com.smartinsole.customer.service;

import com.smartinsole.common.dto.CustomerDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.common.dto.GaitSessionDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.ListOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomerCacheServiceTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private ValueOperations<String, String> valueOps;

    @Mock
    private ListOperations<String, String> listOps;

    private CustomerCacheService cacheService;

    @BeforeEach
    void setUp() {
        cacheService = new CustomerCacheService(redisTemplate);
    }

    @Test
    @DisplayName("Cache, retrieve, and evict CustomerDto in Redis")
    void testCustomerCacheLifecycle() {
        when(redisTemplate.opsForValue()).thenReturn(valueOps);

        CustomerDto dto = CustomerDto.builder()
                .id("cust-redis-1")
                .fullName("Nguyen Van Redis")
                .age(32)
                .createdAt(LocalDateTime.now())
                .build();

        cacheService.cacheCustomer(dto);
        verify(valueOps, times(1)).set(eq("insole:cache:customer:cust-redis-1"), anyString(), eq(Duration.ofMinutes(30)));

        when(valueOps.get("insole:cache:customer:cust-redis-1"))
                .thenReturn("{\"id\":\"cust-redis-1\",\"fullName\":\"Nguyen Van Redis\",\"age\":32}");

        Optional<CustomerDto> cached = cacheService.getCachedCustomer("cust-redis-1");
        assertTrue(cached.isPresent());
        assertEquals("Nguyen Van Redis", cached.get().getFullName());

        cacheService.evictCustomer("cust-redis-1");
        verify(redisTemplate, times(1)).delete("insole:cache:customer:cust-redis-1");
    }

    @Test
    @DisplayName("Cache, retrieve, and evict GaitSessionDto in Redis")
    void testSessionCacheLifecycle() {
        when(redisTemplate.opsForValue()).thenReturn(valueOps);

        GaitSessionDto sessionDto = GaitSessionDto.builder()
                .id("sess-redis-1")
                .customerId("cust-1")
                .status("RECORDING")
                .stepCount(12)
                .build();

        cacheService.cacheSession(sessionDto);
        verify(valueOps, times(1)).set(eq("insole:cache:session:sess-redis-1"), anyString(), eq(Duration.ofMinutes(15)));

        when(valueOps.get("insole:cache:session:sess-redis-1"))
                .thenReturn("{\"id\":\"sess-redis-1\",\"customerId\":\"cust-1\",\"status\":\"RECORDING\",\"stepCount\":12}");

        Optional<GaitSessionDto> cached = cacheService.getCachedSession("sess-redis-1");
        assertTrue(cached.isPresent());
        assertEquals(12, cached.get().getStepCount());

        cacheService.evictSession("sess-redis-1");
        verify(redisTemplate, times(1)).delete("insole:cache:session:sess-redis-1");
    }

    @Test
    @DisplayName("Poll queued footstep from Redis list queue")
    void testPollQueuedFootstep() {
        when(redisTemplate.opsForList()).thenReturn(listOps);
        when(listOps.rightPop("insole:queue:footsteps"))
                .thenReturn("{\"sessionId\":\"sess-99\",\"stepId\":4,\"footSide\":\"right\",\"durationMs\":610.0}");

        Optional<FootstepRawDataDto> step = cacheService.pollQueuedFootstep();
        assertTrue(step.isPresent());
        assertEquals("sess-99", step.get().getSessionId());
        assertEquals(4, step.get().getStepId());
    }
}
