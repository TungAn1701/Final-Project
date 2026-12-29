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
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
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

    @Value("${internal.service.key:smart-insole-internal-service-secret}")
    private String internalServiceKey;

    private final RestTemplate restTemplate;

    public AiInferenceClientService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(1000);
        factory.setReadTimeout(2500);
        this.restTemplate = new RestTemplate(factory);
    }

    public AiInferenceClientService(RestTemplate restTemplate, String aiServiceUrl, String internalServiceKey) {
        this.restTemplate = restTemplate;
        this.aiServiceUrl = aiServiceUrl;
        this.internalServiceKey = internalServiceKey;
    }

    public Optional<AiStepPrediction> predictStep(FootstepRawDataDto rawStep, CustomerEntity customer) {
        if (rawStep == null || rawStep.getSamples() == null || rawStep.getSamples().isEmpty()) {
            return Optional.empty();
        }
        try {
            String url = aiServiceUrl + "/api/v1/ai/predict/step";

            Map<String, Object> body = new HashMap<>();
            body.put("samples", rawStep.getSamples());
            body.put("fsHz", rawStep.getSamplingRateHz() > 0 ? rawStep.getSamplingRateHz() : SensorConstants.DEFAULT_SAMPLING_RATE_HZ);
            body.put("footSide", rawStep.getFootSide() != null ? rawStep.getFootSide() : "right");
            body.put("shoeSizeEu", customer != null && customer.getShoeSizeEu() > 0 ? customer.getShoeSizeEu() : 42.0);
            body.put("weightKg", customer != null && customer.getWeightKg() > 0 ? customer.getWeightKg() : 68.0);
            body.put("heightCm", customer != null && customer.getHeightCm() > 0 ? customer.getHeightCm() : 172.0);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("X-Internal-Service-Key", internalServiceKey);

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);
            AiStepPrediction response = restTemplate.postForObject(url, entity, AiStepPrediction.class);
            return Optional.ofNullable(response);
        } catch (Exception e) {
            log.warn("AI inference unavailable for session {} step {}: {}",
                    rawStep.getSessionId(), rawStep.getStepId(), e.getMessage());
            return Optional.empty();
        }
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
