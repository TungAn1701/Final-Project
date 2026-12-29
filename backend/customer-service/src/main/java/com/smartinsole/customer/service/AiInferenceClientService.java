package com.smartinsole.customer.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.smartinsole.common.constants.SensorConstants;
import com.smartinsole.common.dto.FootstepRawDataDto;
import com.smartinsole.customer.entity.CustomerEntity;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Internal HTTP client calling Python FastAPI ai-service (Strategy 1-3-1-1 Triangle Right Foot).
 * Uses bounded timeouts (1s connect / 2.5s read) and fails gracefully so raw footstep data is never lost.
 */
@Slf4j
@Service
public class AiInferenceClientService {

    @Value("${ai.service.url:http://localhost:8084}")
    private String aiServiceUrl;

    @Value("${internal.service.key}")
    private String internalServiceKey;

    /** ai-service cannot answer right now; the same request may succeed later. */
    public static class AiUnavailableException extends RuntimeException {
        public AiUnavailableException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    private final RestTemplate restTemplate;
    private final RestTemplate batchRestTemplate;

    public AiInferenceClientService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(1000);
        factory.setReadTimeout(2500);
        this.restTemplate = new RestTemplate(factory);
        SimpleClientHttpRequestFactory batchFactory = new SimpleClientHttpRequestFactory();
        batchFactory.setConnectTimeout(1000);
        batchFactory.setReadTimeout(20000);
        this.batchRestTemplate = new RestTemplate(batchFactory);
    }

    public AiInferenceClientService(RestTemplate restTemplate, String aiServiceUrl, String internalServiceKey) {
        this.restTemplate = restTemplate;
        this.batchRestTemplate = restTemplate;
        this.aiServiceUrl = aiServiceUrl;
        this.internalServiceKey = internalServiceKey;
    }

    public Optional<AiStepPrediction> predictStep(FootstepRawDataDto rawStep, CustomerEntity customer) {
        if (rawStep == null || rawStep.getSamples() == null || rawStep.getSamples().isEmpty()) {
            return Optional.empty();
        }
        try {
            String url = aiServiceUrl + "/api/v1/ai/predict/step";

            Map<String, Object> body = personFields(customer);
            body.put("samples", rawStep.getSamples());
            body.put("fsHz", samplingRate(rawStep));
            body.put("footSide", rawStep.getFootSide() != null ? rawStep.getFootSide() : "right");

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers());
            AiStepPrediction response = restTemplate.postForObject(url, entity, AiStepPrediction.class);
            return Optional.ofNullable(response);
        } catch (Exception e) {
            log.warn("AI inference unavailable for session {} step {}: {}",
                    rawStep.getSessionId(), rawStep.getStepId(), e.getMessage());
            return Optional.empty();
        }
    }

    /**
     * Analyses all right-foot steps of a session in one call. The result has one entry per given step, empty for
     * left-foot steps and for steps the AI refused.
     *
     * @throws AiUnavailableException when ai-service is down, times out or fails; nothing was analysed
     */
    public List<Optional<AiStepPrediction>> predictSession(List<FootstepRawDataDto> steps, CustomerEntity customer) {
        List<Optional<AiStepPrediction>> results = new ArrayList<>(Collections.nCopies(steps.size(), Optional.empty()));
        List<Integer> sent = new ArrayList<>();
        List<Map<String, Object>> stepBodies = new ArrayList<>();
        for (int i = 0; i < steps.size(); i++) {
            FootstepRawDataDto step = steps.get(i);
            boolean left = step.getFootSide() != null && "left".equalsIgnoreCase(step.getFootSide().trim());
            if (left || step.getSamples() == null || step.getSamples().isEmpty()) {
                continue;
            }
            Map<String, Object> body = new HashMap<>();
            body.put("stepId", step.getStepId());
            body.put("footSide", "right");
            body.put("fsHz", samplingRate(step));
            body.put("samples", step.getSamples());
            stepBodies.add(body);
            sent.add(i);
        }
        if (sent.isEmpty()) {
            return results;
        }
        Map<String, Object> request = personFields(customer);
        request.put("steps", stepBodies);
        AiSessionPrediction response;
        try {
            response = batchRestTemplate.postForObject(
                    aiServiceUrl + "/api/v1/ai/predict/session", new HttpEntity<>(request, headers()), AiSessionPrediction.class);
        } catch (HttpClientErrorException e) {
            // The request itself is not acceptable, sending it again cannot help
            log.warn("AI refused {} footsteps of session {}: {}", sent.size(), steps.get(0).getSessionId(), e.getStatusCode());
            return results;
        } catch (RestClientException e) {
            throw new AiUnavailableException(e.getMessage(), e);
        }
        List<AiStepPrediction> predictions = response != null ? response.getStepResults() : null;
        if (predictions == null || predictions.size() != sent.size()) {
            throw new AiUnavailableException("ai-service returned an incomplete answer", null);
        }
        for (int i = 0; i < sent.size(); i++) {
            results.set(sent.get(i), Optional.of(predictions.get(i)));
        }
        return results;
    }

    private static double samplingRate(FootstepRawDataDto step) {
        return step.getSamplingRateHz() > 0 ? step.getSamplingRateHz() : SensorConstants.DEFAULT_SAMPLING_RATE_HZ;
    }

    private static Map<String, Object> personFields(CustomerEntity customer) {
        Map<String, Object> body = new HashMap<>();
        body.put("shoeSizeEu", customer != null && customer.getShoeSizeEu() > 0 ? customer.getShoeSizeEu() : 42.0);
        body.put("weightKg", customer != null && customer.getWeightKg() > 0 ? customer.getWeightKg() : 68.0);
        body.put("heightCm", customer != null && customer.getHeightCm() > 0 ? customer.getHeightCm() : 172.0);
        return body;
    }

    private HttpHeaders headers() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Internal-Service-Key", internalServiceKey);
        return headers;
    }

    @Data
    @NoArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class AiSessionPrediction {
        @JsonProperty("step_results")
        private List<AiStepPrediction> stepResults;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class AiStepPrediction {
        @JsonProperty("is_valid_step")
        private Boolean validStep;

        @JsonProperty("valid_confidence")
        private Double validConfidence;

        @JsonProperty("arch_class")
        private Integer archClass;

        @JsonProperty("arch_label")
        private String archLabel;

        @JsonProperty("arch_label_vi")
        private String archLabelVi;

        @JsonProperty("arch_probabilities")
        private ArchProbs archProbabilities;

        @JsonProperty("flat_foot_binary_prob")
        private Double flatFootBinaryProb;

        @JsonProperty("is_flat_foot_screening")
        private Boolean flatFootScreening;

        @JsonProperty("arch_index_predicted")
        private Double archIndexPredicted;

        @JsonProperty("cad_insole_mm_shore")
        private CadSpec cadInsoleMmShore;

        @JsonProperty("clinical_valgus_prob")
        private Double clinicalValgusProb;

        @JsonProperty("tca_angle_deg_est")
        private Double tcaAngleDegEst;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ArchProbs {
        @JsonProperty("high_arch")
        private Double highArch;

        @JsonProperty("normal_arch")
        private Double normalArch;

        @JsonProperty("flat_foot")
        private Double flatFoot;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class CadSpec {
        @JsonProperty("H_arch_mm")
        private Double archHeightMm;

        @JsonProperty("Theta_wedge_deg")
        private Double heelWedgeDeg;

        @JsonProperty("D_cup_mm")
        private Double heelCupDepthMm;

        @JsonProperty("T_meta_mm")
        private Double metaDomeMm;

        @JsonProperty("Shore_arch_A")
        private Double shoreArchA;

        @JsonProperty("Shore_heel_A")
        private Double shoreHeelA;

        @JsonProperty("Shore_fore_A")
        private Double shoreForeA;
    }
}
