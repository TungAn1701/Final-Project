"""FastAPI entrypoint for Smart Orthotic Insole AI Service (Strategy 1-3-1-1)."""

import base64
import hashlib
import hmac
import json
import os
import time
from typing import Any, Dict, List, Optional

import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException, status

from app.predictor import (
    ARCH_CLASS_NAMES,
    ARCH_CLASS_NAMES_VI,
    SmartInsole1311Service,
)
from app.schemas import (
    SessionPredictRequest,
    SessionPredictResponse,
    StepPredictRequest,
    StepPredictResponse,
)

def _required_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable {name}")
    return value


JWT_SECRET = _required_env("JWT_SECRET")
INTERNAL_SERVICE_KEY = _required_env("INTERNAL_SERVICE_KEY")

app = FastAPI(
    title="Smart Insole AI Inference Service (1-3-1-1 Triangle Right Foot)",
    version="1.0.0",
    description=(
        "3-Stage Machine Learning Inference API for Strategy 1-3-1-1 Inverted Triangle "
        "(P3 near P5, Right Foot EU 41-43, 14cm pad)."
    ),
)

predictor = SmartInsole1311Service()


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def _verify_hs_jwt(token: str, secret: str) -> bool:
    """Verify standard HS256/HS384/HS512 JWT issued by api-gateway (jjwt)."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return False
        header_b64, payload_b64, sig_b64 = parts
        header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        alg = header.get("alg", "")
        hash_map = {
            "HS256": hashlib.sha256,
            "HS384": hashlib.sha384,
            "HS512": hashlib.sha512,
        }
        digest_mod = hash_map.get(alg)
        if digest_mod is None:
            return False

        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            secret.encode("utf-8"), signing_input, digest_mod
        ).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            return False

        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        exp = payload.get("exp")
        if exp is not None and float(exp) < time.time():
            return False
        return True
    except Exception:
        return False


def require_service_or_jwt(
    x_internal_service_key: Optional[str] = Header(default=None, alias="X-Internal-Service-Key"),
    authorization: Optional[str] = Header(default=None, alias="Authorization"),
) -> str:
    """Authorize internal microservices via X-Internal-Service-Key or end-users via Gateway JWT."""
    if x_internal_service_key and hmac.compare_digest(
        x_internal_service_key, INTERNAL_SERVICE_KEY
    ):
        return "SERVICE"

    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:].strip()
        if _verify_hs_jwt(token, JWT_SECRET):
            return "JWT_USER"

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing or invalid authentication credentials",
    )


def _samples_to_matrix(samples) -> np.ndarray:
    return np.array(
        [[s.p0, s.p1, s.p2, s.p3, s.p4, s.p5] for s in samples],
        dtype=np.float64,
    )


@app.get("/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "UP",
        "service": "ai-service",
        "port": int(os.getenv("PORT", "8084")),
        "sensor_layout": "1-3-1-1-TRIANGLE-RIGHT-41-43",
        "loaded_models": predictor.loaded_models,
        "flat_foot_threshold": predictor.flat_threshold,
    }


@app.get("/api/v1/ai/sensor-config")
def get_sensor_config() -> Dict[str, Any]:
    return predictor.sensor_config


@app.post("/api/v1/ai/predict/step", response_model=StepPredictResponse)
def predict_step(
    req: StepPredictRequest,
    _caller: str = Depends(require_service_or_jwt),
) -> Dict[str, Any]:
    signals = _samples_to_matrix(req.samples)
    return predictor.predict_step(
        signals_6ch=signals,
        shoe_size_eu=req.shoeSizeEu,
        foot_length_cm=req.footLengthCm,
        foot_width_cm=req.footWidthCm,
        weight_kg=req.weightKg,
        height_cm=req.heightCm,
        fs_hz=req.fsHz,
    )


@app.post("/api/v1/ai/predict/session", response_model=SessionPredictResponse)
def predict_session(
    req: SessionPredictRequest,
    _caller: str = Depends(require_service_or_jwt),
) -> Dict[str, Any]:
    step_results: List[Dict[str, Any]] = []
    valid_right_results: List[Dict[str, Any]] = []
    all_right_results: List[Dict[str, Any]] = []
    skipped_left = 0

    right_steps = [s for s in req.steps if (s.footSide or "right").strip().lower() != "left"]
    predictions = iter(
        predictor.predict_steps(
            [(_samples_to_matrix(s.samples), s.fsHz) for s in right_steps],
            shoe_size_eu=req.shoeSizeEu,
            foot_length_cm=req.footLengthCm,
            foot_width_cm=req.footWidthCm,
            weight_kg=req.weightKg,
            height_cm=req.heightCm,
        )
    )

    for idx, step in enumerate(req.steps, start=1):
        side = (step.footSide or "right").strip().lower()
        step_id = step.stepId if step.stepId is not None else idx
        if side == "left":
            skipped_left += 1
            step_results.append(
                {
                    "stepId": step_id,
                    "footSide": "left",
                    "analysisStatus": "SKIPPED_LEFT",
                }
            )
            continue

        res = next(predictions)
        step_results.append(
            {
                "stepId": step_id,
                "footSide": "right",
                "analysisStatus": "ANALYZED" if res["is_valid_step"] else "INVALID_STEP",
                **res,
            }
        )
        all_right_results.append(res)
        if res["is_valid_step"]:
            valid_right_results.append(res)

    # Never derive a diagnosis from steps the Stage 1 model rejected
    pool = valid_right_results
    if not pool:
        return {
            "sensor_layout": "1-3-1-1-TRIANGLE-RIGHT-41-43",
            "total_steps_evaluated": len(all_right_results),
            "valid_step_count": 0,
            "skipped_left_count": skipped_left,
            "step_results": step_results,
        }

    avg_high = float(np.mean([r["arch_probabilities"]["high_arch"] for r in pool]))
    avg_norm = float(np.mean([r["arch_probabilities"]["normal_arch"] for r in pool]))
    avg_flat = float(np.mean([r["arch_probabilities"]["flat_foot"] for r in pool]))
    agg_cls = int(np.argmax([avg_high, avg_norm, avg_flat]))
    avg_ai = float(np.mean([r["arch_index_predicted"] for r in pool]))
    avg_flat_bin = float(np.mean([r["flat_foot_binary_prob"] for r in pool]))

    cad_keys = [
        "H_arch_mm",
        "Theta_wedge_deg",
        "D_cup_mm",
        "T_meta_mm",
        "Shore_arch_A",
        "Shore_heel_A",
        "Shore_fore_A",
    ]
    agg_cad = {}
    for k in cad_keys:
        digits = 1 if "Shore" in k else 2
        agg_cad[k] = round(float(np.mean([r["cad_insole_mm_shore"][k] for r in pool])), digits)

    return {
        "sensor_layout": "1-3-1-1-TRIANGLE-RIGHT-41-43",
        "total_steps_evaluated": len(all_right_results),
        "valid_step_count": len(valid_right_results),
        "skipped_left_count": skipped_left,
        "arch_class": agg_cls,
        "arch_label": ARCH_CLASS_NAMES[agg_cls],
        "arch_label_vi": ARCH_CLASS_NAMES_VI[agg_cls],
        "arch_probabilities": {
            "high_arch": round(avg_high, 4),
            "normal_arch": round(avg_norm, 4),
            "flat_foot": round(avg_flat, 4),
        },
        "flat_foot_binary_prob": round(avg_flat_bin, 4),
        "is_flat_foot_screening": bool(avg_flat_bin >= predictor.flat_threshold),
        "arch_index_predicted": round(avg_ai, 4),
        "cad_insole_mm_shore": agg_cad,
        "step_results": step_results,
    }
