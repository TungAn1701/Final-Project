package com.smartinsole.ingestion.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartinsole.common.constants.SensorConstants;
import com.smartinsole.common.dto.FSRSampleDto;
import com.smartinsole.common.dto.FootstepRawDataDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Slf4j
@Service
public class BufferManagerService {

    public static final String REDIS_BUFFER_META_PREFIX = "insole:buffer:";
    public static final String REDIS_FOOTSTEP_QUEUE_KEY = "insole:queue:footsteps";
    public static final Duration BUFFER_TTL = Duration.ofMinutes(15);
    public static final int MAX_ACTIVE_BUFFERS = 1000;
    public static final long MAX_FOOTSTEP_QUEUE_SIZE = 1000L;

    @Value("${customer.service.url:http://localhost:8082}")
    private String customerServiceUrl;

    @Value("${internal.service.key:smart-insole-internal-service-secret}")
    private String internalServiceKey = "smart-insole-internal-service-secret";

    private final RestTemplate restTemplate;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final ExecutorService executorService = Executors.newFixedThreadPool(8);

    @Autowired
    public BufferManagerService(
            RestTemplate restTemplate,
            @Autowired(required = false) StringRedisTemplate redisTemplate,
            @Autowired(required = false) ObjectMapper objectMapper
    ) {
        this.restTemplate = restTemplate;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    public BufferManagerService(RestTemplate restTemplate) {
        this(restTemplate, null, new ObjectMapper());
    }

    private enum GaitPhase {
        SWING_PHASE,
        STANCE_PHASE
    }

    private static class SessionBuffer {
        final String sessionId;
        final String footSide;
        GaitPhase currentPhase = GaitPhase.SWING_PHASE;
        int currentStepId = 0;
        final List<FSRSampleDto> currentSamples = new ArrayList<>();
        int consecutiveLowCount = 0;
        volatile long lastUpdatedMs = System.currentTimeMillis();

        SessionBuffer(String sessionId, String footSide) {
            this.sessionId = sessionId;
            this.footSide = footSide;
        }
    }

    private final Map<String, SessionBuffer> buffers = new ConcurrentHashMap<>();

    private String buildRedisMetaKey(String sessionId, String footSide) {
        String side = footSide != null ? footSide : "right";
        return REDIS_BUFFER_META_PREFIX + sessionId + ":" + side + ":meta";
    }

    private SessionBuffer getBuffer(String sessionId, String footSide) {
        String side = footSide != null ? footSide : "right";
        String key = sessionId + "_" + side;
        if (!buffers.containsKey(key) && buffers.size() >= MAX_ACTIVE_BUFFERS) {
            evictStaleBuffers();
            if (buffers.size() >= MAX_ACTIVE_BUFFERS) {
                buffers.entrySet().stream()
                        .min(Comparator.comparingLong(e -> e.getValue().lastUpdatedMs))
                        .map(Map.Entry::getKey)
                        .ifPresent(buffers::remove);
            }
        }
        SessionBuffer buffer = buffers.computeIfAbsent(key, k -> {
            SessionBuffer created = new SessionBuffer(sessionId, side);
            restoreBufferStateFromRedis(created);
            return created;
        });
        buffer.lastUpdatedMs = System.currentTimeMillis();
        return buffer;
    }

    @Scheduled(fixedRate = 60000)
    public void evictStaleBuffers() {
        long now = System.currentTimeMillis();
        long ttlMs = BUFFER_TTL.toMillis();
        buffers.entrySet().removeIf(entry -> (now - entry.getValue().lastUpdatedMs) > ttlMs);
    }

    private void restoreBufferStateFromRedis(SessionBuffer buf) {
        if (redisTemplate == null) {
            return;
        }
        try {
            String redisKey = buildRedisMetaKey(buf.sessionId, buf.footSide);
            Object stepIdObj = redisTemplate.opsForHash().get(redisKey, "stepId");
            if (stepIdObj != null) {
                buf.currentStepId = Integer.parseInt(stepIdObj.toString());
                log.debug("Restored stepId={} from Redis for session {} ({})", buf.currentStepId, buf.sessionId, buf.footSide);
            }
        } catch (Exception e) {
            log.debug("Redis buffer state restore skipped: {}", e.getMessage());
        }
    }

    public void syncBufferStateToRedis(SessionBuffer buf) {
        if (redisTemplate == null) {
            return;
        }
        try {
            String redisKey = buildRedisMetaKey(buf.sessionId, buf.footSide);
            Map<String, String> meta = new HashMap<>();
            meta.put("phase", buf.currentPhase.name());
            meta.put("stepId", String.valueOf(buf.currentStepId));
            meta.put("sampleCount", String.valueOf(buf.currentSamples.size()));
            redisTemplate.opsForHash().putAll(redisKey, meta);
            redisTemplate.expire(redisKey, BUFFER_TTL);
        } catch (Exception e) {
            log.debug("Redis buffer state sync skipped: {}", e.getMessage());
        }
    }

    public boolean pushStepToRedisQueue(FootstepRawDataDto step) {
        if (redisTemplate == null || step == null) {
            return false;
        }
        try {
            String payload = objectMapper.writeValueAsString(step);
            redisTemplate.opsForList().leftPush(REDIS_FOOTSTEP_QUEUE_KEY, payload);
            redisTemplate.opsForList().trim(REDIS_FOOTSTEP_QUEUE_KEY, 0, MAX_FOOTSTEP_QUEUE_SIZE - 1);
            log.debug("Queued footstep {} for session {} into Redis list {}",
                    step.getStepId(), step.getSessionId(), REDIS_FOOTSTEP_QUEUE_KEY);
            return true;
        } catch (Exception e) {
            log.warn("Failed to push footstep to Redis queue: {}", e.getMessage());
            return false;
        }
    }

    public void clearBuffer(String sessionId, String footSide) {
        String side = footSide != null ? footSide : "right";
        String key = sessionId + "_" + side;
        buffers.remove(key);
        if (redisTemplate != null) {
            try {
                redisTemplate.delete(buildRedisMetaKey(sessionId, side));
            } catch (Exception e) {
                log.debug("Redis buffer delete skipped: {}", e.getMessage());
            }
        }
        log.info("Evicted gait buffer for session: {} ({})", sessionId, side);
    }

    public Optional<FootstepRawDataDto> processSample(String sessionId, String footSide, FSRSampleDto sample) {
        SessionBuffer buf = getBuffer(sessionId, footSide);
        synchronized (buf) {
            double totalP = sample.getTotalPressure();

            if (buf.currentPhase == GaitPhase.SWING_PHASE) {
                // Heel strike detection
                if (totalP >= SensorConstants.STEP_START_PRESSURE_THRESHOLD_KPA) {
                    buf.currentPhase = GaitPhase.STANCE_PHASE;
                    buf.currentStepId++;
                    buf.currentSamples.clear();
                    buf.currentSamples.add(sample);
                    buf.consecutiveLowCount = 0;
                    syncBufferStateToRedis(buf);
                    log.debug("Step {} started for session {} (P_total: {} kPa)", buf.currentStepId, sessionId, totalP);
                }
                return Optional.empty();

            } else {
                // Stance phase in progress
                buf.currentSamples.add(sample);

                if (totalP < SensorConstants.STEP_END_PRESSURE_THRESHOLD_KPA) {
                    buf.consecutiveLowCount++;
                } else {
                    buf.consecutiveLowCount = 0;
                }

                boolean isEndOfStep = buf.consecutiveLowCount >= 2;
                boolean isOverflow = buf.currentSamples.size() >= SensorConstants.MAX_STANCE_SAMPLES;

                if (isEndOfStep || isOverflow) {
                    buf.currentPhase = GaitPhase.SWING_PHASE;
                    int count = buf.currentSamples.size();

                    if (count >= SensorConstants.MIN_STANCE_SAMPLES) {
                        double tStart = buf.currentSamples.get(0).getTimestampMs();
                        double tEnd = buf.currentSamples.get(count - 1).getTimestampMs();
                        double durationMs = Math.max(tEnd - tStart, (count / SensorConstants.DEFAULT_SAMPLING_RATE_HZ) * 1000.0);

                        FootstepRawDataDto step = FootstepRawDataDto.builder()
                                .sessionId(buf.sessionId)
                                .stepId(buf.currentStepId)
                                .footSide(buf.footSide)
                                .samplingRateHz(SensorConstants.DEFAULT_SAMPLING_RATE_HZ)
                                .samples(new ArrayList<>(buf.currentSamples))
                                .durationMs(Math.round(durationMs * 10.0) / 10.0)
                                .build();

                        buf.currentSamples.clear();
                        syncBufferStateToRedis(buf);
                        log.info("Footstep {} segmented: {} samples, {} ms for session {}",
                                step.getStepId(), count, step.getDurationMs(), sessionId);

                        // Publish step to Redis queue & persist into Customer Session history
                        pushStepToRedisQueue(step);
                        saveStepToCustomerSession(step);

                        return Optional.of(step);
                    } else {
                        log.debug("Step discarded: too short ({} samples)", count);
                        buf.currentSamples.clear();
                        syncBufferStateToRedis(buf);
                        return Optional.empty();
                    }
                }
            }
            return Optional.empty();
        }
    }

    public void saveStepToCustomerSession(FootstepRawDataDto step) {
        executorService.submit(() -> {
            try {
                String url = customerServiceUrl + "/api/v1/sessions/" + step.getSessionId() + "/footsteps";
                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(MediaType.APPLICATION_JSON);
                headers.set("X-Internal-Service-Key", internalServiceKey);
                HttpEntity<FootstepRawDataDto> entity = new HttpEntity<>(step, headers);
                restTemplate.postForObject(url, entity, Object.class);
                log.debug("Saved footstep {} to customer session {}", step.getStepId(), step.getSessionId());
            } catch (Exception e) {
                log.debug("Could not record step to customer session (session might be standalone): {}", e.getMessage());
            }
        });
    }

    public FSRSampleDto parseBleBinaryPacket(byte[] packet) {
        if (packet == null || packet.length != SensorConstants.BLE_PACKET_SIZE) {
            log.warn("Invalid BLE packet length: {}", packet != null ? packet.length : 0);
            return null;
        }

        // Header check: 0xAA 0x55
        if (packet[0] != (byte) 0xAA || packet[1] != (byte) 0x55) {
            log.warn("Invalid BLE header: [{}, {}]", packet[0], packet[1]);
            return null;
        }

        // Checksum check: sum of bytes 0..18 modulo 256 matches byte 19
        int checksum = 0;
        for (int i = 0; i < 19; i++) {
            checksum += (packet[i] & 0xFF);
        }
        if ((checksum & 0xFF) != (packet[19] & 0xFF)) {
            log.warn("BLE packet checksum failed: expected {}, received {}", (checksum & 0xFF), (packet[19] & 0xFF));
            return null;
        }

        ByteBuffer buffer = ByteBuffer.wrap(packet).order(ByteOrder.LITTLE_ENDIAN);
        buffer.position(2); // Skip header

        long timestamp = Integer.toUnsignedLong(buffer.getInt());

        double[] p = new double[6];
        for (int i = 0; i < 6; i++) {
            int raw = Short.toUnsignedInt(buffer.getShort());
            // Fixed-point: BLE sends pressure in deci-kPa (p * 10)
            p[i] = Math.round((raw / 10.0) * 10.0) / 10.0;
        }

        return FSRSampleDto.builder()
                .timestampMs(timestamp)
                .p0(p[0])
                .p1(p[1])
                .p2(p[2])
                .p3(p[3])
                .p4(p[4])
                .p5(p[5])
                .build();
    }
}
