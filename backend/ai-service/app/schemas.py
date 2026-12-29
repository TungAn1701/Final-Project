"""Pydantic request/response schemas for AI Inference Microservice (Strategy 1-3-1-1)."""

from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class FSRSampleIn(BaseModel):
    timestampMs: Optional[float] = 0.0
    p0: float = Field(0.0, ge=0.0, description="Heel (RP-S40-ST)")
    p1: float = Field(0.0, ge=0.0, description="MT1 Big Toe Joint (RP-S40-ST)")
    p2: float = Field(0.0, ge=0.0, description="Anterior Medial Arch (RP-C18.4-ST)")
    p3: float = Field(0.0, ge=0.0, description="Apex Medial Arch near P5 (RP-C18.4-ST)")
    p4: float = Field(0.0, ge=0.0, description="Posterior Medial Arch (RP-C18.4-ST)")
    p5: float = Field(0.0, ge=0.0, description="Lateral Arch / Cuboid (RP-C18.4-ST)")


class StepPredictRequest(BaseModel):
    samples: List[FSRSampleIn] = Field(..., min_length=1, description="Time-series 6-channel samples (T, 6)")
    fsHz: float = Field(50.0, gt=0.0, le=1000.0)
    footSide: str = Field("right")
    shoeSizeEu: float = Field(42.0, ge=28.0, le=52.0)
    footLengthCm: Optional[float] = Field(None, ge=18.0, le=34.0)
    footWidthCm: Optional[float] = Field(None, ge=6.0, le=15.0)
    weightKg: float = Field(68.0, ge=20.0, le=200.0)
    heightCm: float = Field(172.0, ge=100.0, le=230.0)


class CadInsoleSpecOut(BaseModel):
    H_arch_mm: float
    Theta_wedge_deg: float
    D_cup_mm: float
    T_meta_mm: float
    Shore_arch_A: float
    Shore_heel_A: float
    Shore_fore_A: float


class ArchProbabilitiesOut(BaseModel):
    high_arch: float
    normal_arch: float
    flat_foot: float


class BiomechanicalSummaryOut(BaseModel):
    mlar: float
    atlr: float
    arch_grad: float
    hfr: float
    p_ratio: float
    t_stance_ms: float
    duty_arch_pct: float
    delta_cop_x_mm: float


class StepPredictResponse(BaseModel):
    sensor_layout: str = "1-3-1-1-TRIANGLE-RIGHT-41-43"
    side: str = "Right"
    is_valid_step: bool
    valid_confidence: float
    arch_class: int
    arch_label: str
    arch_label_vi: str
    arch_probabilities: ArchProbabilitiesOut
    flat_foot_binary_prob: float
    flat_foot_threshold: float
    is_flat_foot_screening: bool
    arch_index_predicted: float
    cad_insole_mm_shore: CadInsoleSpecOut
    biomechanics: BiomechanicalSummaryOut
    clinical_valgus_prob: Optional[float] = None
    tca_angle_deg_est: Optional[float] = None


class SessionStepInput(BaseModel):
    stepId: Optional[int] = None
    footSide: str = "right"
    fsHz: float = Field(50.0, gt=0.0, le=1000.0)
    samples: List[FSRSampleIn] = Field(..., min_length=1)


class SessionPredictRequest(BaseModel):
    steps: List[SessionStepInput] = Field(..., min_length=1)
    shoeSizeEu: float = Field(42.0, ge=28.0, le=52.0)
    footLengthCm: Optional[float] = Field(None, ge=18.0, le=34.0)
    footWidthCm: Optional[float] = Field(None, ge=6.0, le=15.0)
    weightKg: float = Field(68.0, ge=20.0, le=200.0)
    heightCm: float = Field(172.0, ge=100.0, le=230.0)


class SessionPredictResponse(BaseModel):
    sensor_layout: str = "1-3-1-1-TRIANGLE-RIGHT-41-43"
    total_steps_evaluated: int
    valid_step_count: int
    skipped_left_count: int
    arch_class: Optional[int] = None
    arch_label: Optional[str] = None
    arch_label_vi: Optional[str] = None
    arch_probabilities: Optional[ArchProbabilitiesOut] = None
    flat_foot_binary_prob: Optional[float] = None
    is_flat_foot_screening: Optional[bool] = None
    arch_index_predicted: Optional[float] = None
    cad_insole_mm_shore: Optional[CadInsoleSpecOut] = None
    step_results: List[Dict]
