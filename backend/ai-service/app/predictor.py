"""
30-feature biomechanical extraction & 3-stage ML inference engine
for Strategy 1-3-1-1 Inverted Triangle (Apex P3 near P5) — Right Foot EU 41-43.

Channel order [p0..p5]:
  - p0: Heel (RP-S40-ST, 40x40 mm)                 -> anat (0, 35) mm
  - p1: MT1 / 1st Metatarsal (RP-S40-ST, 40x40 mm) -> anat (-10, 195) mm
  - p2: Anterior Medial Arch (RP-C18.4-ST, Ø18.4)  -> anat (-8, 150) mm
  - p3: Apex Medial Arch near P5 (RP-C18.4-ST)     -> anat (+8, 115) mm
  - p4: Posterior Medial Arch (RP-C18.4-ST)        -> anat (-8, 80) mm
  - p5: Lateral Arch / Cuboid (RP-C18.4-ST)        -> anat (+32, 115) mm
"""

import json
import pathlib
from typing import Any, Dict, List, Optional, Sequence, Tuple

import joblib
import numpy as np

SERVICE_ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_MODEL_DIR = SERVICE_ROOT / "models"
DEFAULT_CONFIG_PATH = SERVICE_ROOT / "sensor_config_1311_right.json"

FEATURE_NAMES = [
    "P0_max", "P1_max", "P2_max", "P3_max", "P4_max", "P5_max",
    "I0", "I1", "I2", "I3", "I4", "I5",
    "MLAR", "ATLR", "Arch_Grad", "HFR", "P_ratio",
    "T_stance", "Delta_t_peak", "Duty_arch", "HLR", "POR",
    "Delta_COP_x", "L_COP", "V_COP",
    "FootLength", "FootWidth", "AspectRatio", "Weight", "BMI",
]

ARCH_CLASS_NAMES = {
    0: "High Arch (Pes Cavus)",
    1: "Normal Arch",
    2: "Flat Foot (Pes Planus)",
}

ARCH_CLASS_NAMES_VI = {
    0: "Bàn chân vòm cao (Pes Cavus)",
    1: "Vòm bàn chân bình thường (Normal Arch)",
    2: "Bàn chân bẹt (Pes Planus)",
}


def derive_foot_dimensions(
    shoe_size_eu: float = 42.0,
    foot_length_cm: Optional[float] = None,
    foot_width_cm: Optional[float] = None,
) -> Tuple[float, float]:
    """Derive foot length & width (cm) calibrated to EU 42 = 26.5 x 9.5 cm."""
    if foot_length_cm is not None and foot_length_cm > 0:
        length = float(foot_length_cm)
    else:
        eu = float(shoe_size_eu) if shoe_size_eu and shoe_size_eu > 0 else 42.0
        length = 26.5 + (eu - 42.0) * 0.667
        length = float(np.clip(length, 22.0, 30.0))

    if foot_width_cm is not None and foot_width_cm > 0:
        width = float(foot_width_cm)
    else:
        width = float(round(length * (9.5 / 26.5), 2))
    return round(length, 2), round(width, 2)


def extract_features_from_signals(
    signals_6ch: np.ndarray,
    coords_x_mm: np.ndarray,
    coords_y_mm: np.ndarray,
    foot_length_cm: float = 26.5,
    foot_width_cm: float = 9.5,
    weight_kg: float = 68.0,
    height_cm: float = 172.0,
    fs_hz: float = 50.0,
    active_threshold_kpa: float = 5.0,
) -> Tuple[np.ndarray, Dict[str, float]]:
    """
    Extract exact 30-dimensional biomechanical feature vector from (T, 6) signals.
    Matches predict_from_hardware_1311_right.py identically.
    """
    sig = np.asarray(signals_6ch, dtype=np.float64)
    if sig.ndim == 1:
        sig = sig.reshape(1, 6)
    if sig.shape[1] != 6:
        raise ValueError(f"Expected shape (T, 6) for [p0..p5], got {sig.shape}")

    sig = np.maximum(np.nan_to_num(sig, nan=0.0, posinf=0.0, neginf=0.0), 0.0)
    dt = 1.0 / max(float(fs_hz), 1.0)
    eps = 1e-6

    s0, s1, s2, s3, s4, s5 = sig[:, 0], sig[:, 1], sig[:, 2], sig[:, 3], sig[:, 4], sig[:, 5]

    # Group 1: 6 Peak pressures (kPa)
    p0_max, p1_max, p2_max, p3_max, p4_max, p5_max = (
        float(s0.max()), float(s1.max()), float(s2.max()),
        float(s3.max()), float(s4.max()), float(s5.max()),
    )

    # Group 2: 6 Impulses (kPa*s)
    i0, i1, i2, i3, i4, i5 = (
        float(s0.sum() * dt), float(s1.sum() * dt), float(s2.sum() * dt),
        float(s3.sum() * dt), float(s4.sum() * dt), float(s5.sum() * dt),
    )
    sum_impulse = i0 + i1 + i2 + i3 + i4 + i5 + eps

    # Group 3: 5 Biomechanical ratios for 1-3-1-1 Inverted Triangle
    mlar = (p2_max + p3_max + p4_max) / (p5_max + eps)
    atlr = (i2 + i3 + i4) / sum_impulse
    arch_grad = p3_max / (0.5 * (p2_max + p4_max) + eps)
    hfr = p0_max / (p1_max + eps)
    p_list = [p0_max, p1_max, p2_max, p3_max, p4_max, p5_max]
    p_ratio = (sum(p_list) / 6.0) / (max(p_list) + eps)

    # Group 4 & 5: Temporal dynamics & COP trajectory
    sum_p_t = sig.sum(axis=1)
    act_idx = np.where(sum_p_t > active_threshold_kpa)[0]
    if len(act_idx) > 1:
        t_stance = float(len(act_idx) * dt * 1000.0)
        t_peak_p0 = float(np.argmax(s0) * dt * 1000.0)
        t_peak_p1 = float(np.argmax(s1) * dt * 1000.0)
        delta_t_peak = t_peak_p1 - t_peak_p0

        arch_active = np.sum(
            (s2 > active_threshold_kpa) | (s3 > active_threshold_kpa) | (s4 > active_threshold_kpa)
        )
        duty_arch = float((arch_active / len(act_idx)) * 100.0)

        t_start = float(act_idx[0] * dt * 1000.0)
        rise_sec = max((t_peak_p0 - t_start) / 1000.0, dt)
        hlr = p0_max / rise_sec

        n_tail = max(1, int(round(0.05 / dt)))
        t_end = int(act_idx[-1])
        t_prev = max(0, t_end - n_tail)
        por = float(abs(s1[t_end] - s1[t_prev]) / (n_tail * dt + eps))

        w_act = sig[act_idx]
        denom = sum_p_t[act_idx] + eps
        cop_x = (w_act @ coords_x_mm) / denom
        cop_y = (w_act @ coords_y_mm) / denom
        delta_cop_x = float(cop_x.max() - cop_x.min())
        dx = np.diff(cop_x)
        dy = np.diff(cop_y)
        l_cop = float(np.sum(np.sqrt(dx * dx + dy * dy)))
        v_cop = float(l_cop / (t_stance / 1000.0 + eps))
    else:
        t_stance = delta_t_peak = duty_arch = hlr = por = 0.0
        delta_cop_x = l_cop = v_cop = 0.0

    # Group 6: 5 Anthropometric features
    aspect_ratio = float(foot_width_cm) / max(float(foot_length_cm), 1.0)
    bmi = float(weight_kg) / ((max(float(height_cm), 50.0) / 100.0) ** 2)

    feat = np.array([
        p0_max, p1_max, p2_max, p3_max, p4_max, p5_max,
        i0, i1, i2, i3, i4, i5,
        mlar, atlr, arch_grad, hfr, p_ratio,
        t_stance, delta_t_peak, duty_arch, hlr, por,
        delta_cop_x, l_cop, v_cop,
        float(foot_length_cm), float(foot_width_cm), aspect_ratio, float(weight_kg), bmi,
    ], dtype=np.float64)

    summary = {
        "mlar": round(float(mlar), 4),
        "atlr": round(float(atlr), 4),
        "arch_grad": round(float(arch_grad), 4),
        "hfr": round(float(hfr), 4),
        "p_ratio": round(float(p_ratio), 4),
        "t_stance_ms": round(float(t_stance), 1),
        "duty_arch_pct": round(float(duty_arch), 1),
        "delta_cop_x_mm": round(float(delta_cop_x), 2),
    }
    return feat, summary


class SmartInsole1311Service:
    """Loads all 7 Strategy 1-3-1-1 models once at startup and serves predictions."""

    def __init__(
        self,
        model_dir: pathlib.Path = DEFAULT_MODEL_DIR,
        config_path: pathlib.Path = DEFAULT_CONFIG_PATH,
    ):
        self.model_dir = pathlib.Path(model_dir)
        self.config_path = pathlib.Path(config_path)

        with open(self.config_path, encoding="utf-8") as f:
            self.sensor_config: Dict[str, Any] = json.load(f)

        self.coords_x_mm = np.array(
            [s["anat_mm"][0] for s in self.sensor_config["sensors"]], dtype=np.float64
        )
        self.coords_y_mm = np.array(
            [s["anat_mm"][1] for s in self.sensor_config["sensors"]], dtype=np.float64
        )
        self.flat_threshold = float(self.sensor_config.get("flat_foot_binary_threshold", 0.7561))

        self.stage1 = joblib.load(self.model_dir / "model_stage1_footstep_detector.joblib")
        self.stage2_clf = joblib.load(self.model_dir / "model_stage2_arch_classifier.joblib")
        self.stage2_ai = joblib.load(self.model_dir / "model_stage2_ai_regressor.joblib")
        self.stage3_cad = joblib.load(self.model_dir / "model_stage3_insole_designer.joblib")

        bin_path = self.model_dir / "model_stage2_flatfoot_binary.joblib"
        self.stage2_flat_bin = joblib.load(bin_path) if bin_path.exists() else None

        fsr_path = self.model_dir / "model_fsr_valgus_classifier.joblib"
        self.fsr_valgus = joblib.load(fsr_path) if fsr_path.exists() else None

        tca_path = self.model_dir / "model_fsr_tca_regressor.joblib"
        self.fsr_tca = joblib.load(tca_path) if tca_path.exists() else None

        self.loaded_models = [
            "model_stage1_footstep_detector",
            "model_stage2_arch_classifier",
            "model_stage2_ai_regressor",
            "model_stage3_insole_designer",
        ]
        if self.stage2_flat_bin is not None:
            self.loaded_models.append("model_stage2_flatfoot_binary")
        if self.fsr_valgus is not None:
            self.loaded_models.append("model_fsr_valgus_classifier")
        if self.fsr_tca is not None:
            self.loaded_models.append("model_fsr_tca_regressor")

    def predict_step(
        self,
        signals_6ch: np.ndarray,
        shoe_size_eu: float = 42.0,
        foot_length_cm: Optional[float] = None,
        foot_width_cm: Optional[float] = None,
        weight_kg: float = 68.0,
        height_cm: float = 172.0,
        fs_hz: float = 50.0,
    ) -> Dict[str, Any]:
        return self.predict_steps(
            [(signals_6ch, fs_hz)],
            shoe_size_eu=shoe_size_eu,
            foot_length_cm=foot_length_cm,
            foot_width_cm=foot_width_cm,
            weight_kg=weight_kg,
            height_cm=height_cm,
        )[0]

    def predict_steps(
        self,
        steps: Sequence[Tuple[np.ndarray, float]],
        shoe_size_eu: float = 42.0,
        foot_length_cm: Optional[float] = None,
        foot_width_cm: Optional[float] = None,
        weight_kg: float = 68.0,
        height_cm: float = 172.0,
    ) -> List[Dict[str, Any]]:
        """Run every model once over all (signals, fs_hz) steps of one person; results keep the input order."""
        if not steps:
            return []
        length_cm, width_cm = derive_foot_dimensions(shoe_size_eu, foot_length_cm, foot_width_cm)
        extracted = [
            extract_features_from_signals(
                signals_6ch=signals,
                coords_x_mm=self.coords_x_mm,
                coords_y_mm=self.coords_y_mm,
                foot_length_cm=length_cm,
                foot_width_cm=width_cm,
                weight_kg=weight_kg,
                height_cm=height_cm,
                fs_hz=fs_hz,
            )
            for signals, fs_hz in steps
        ]
        feats = np.vstack([vec for vec, _ in extracted])

        valid_probs = self.stage1.predict_proba(feats)[:, 1]
        arch_probs = self.stage2_clf.predict_proba(feats)
        ai_preds = self.stage2_ai.predict(feats)
        flat_probs = (
            self.stage2_flat_bin.predict_proba(feats)[:, 1]
            if self.stage2_flat_bin is not None
            else arch_probs[:, 2]
        )
        cads = self.stage3_cad.predict(feats)
        valgus = self.fsr_valgus.predict_proba(feats)[:, 1] if self.fsr_valgus is not None else None
        tca = self.fsr_tca.predict(feats) if self.fsr_tca is not None else None

        return [
            self._build_result(
                biomech=extracted[i][1],
                valid_prob=float(valid_probs[i]),
                arch_probs=arch_probs[i],
                ai_pred=float(ai_preds[i]),
                flat_prob=float(flat_probs[i]),
                cad=cads[i],
                valgus_prob=float(valgus[i]) if valgus is not None else None,
                tca_deg=float(tca[i]) if tca is not None else None,
            )
            for i in range(len(steps))
        ]

    def _build_result(
        self,
        biomech: Dict[str, float],
        valid_prob: float,
        arch_probs: np.ndarray,
        ai_pred: float,
        flat_prob: float,
        cad: np.ndarray,
        valgus_prob: Optional[float],
        tca_deg: Optional[float],
    ) -> Dict[str, Any]:
        is_valid = bool(valid_prob >= 0.5)
        arch_cls = int(np.argmax(arch_probs))
        result: Dict[str, Any] = {
            "sensor_layout": "1-3-1-1-TRIANGLE-RIGHT-41-43",
            "side": "Right",
            "is_valid_step": is_valid,
            "valid_confidence": round(valid_prob, 4),
            "arch_class": arch_cls,
            "arch_label": ARCH_CLASS_NAMES[arch_cls],
            "arch_label_vi": ARCH_CLASS_NAMES_VI[arch_cls],
            "arch_probabilities": {
                "high_arch": round(float(arch_probs[0]), 4),
                "normal_arch": round(float(arch_probs[1]), 4),
                "flat_foot": round(float(arch_probs[2]), 4),
            },
            "flat_foot_binary_prob": round(flat_prob, 4),
            "flat_foot_threshold": round(self.flat_threshold, 4),
            "is_flat_foot_screening": bool(flat_prob >= self.flat_threshold),
            "arch_index_predicted": round(ai_pred, 4),
            "cad_insole_mm_shore": {
                "H_arch_mm": round(float(cad[0]), 2),
                "Theta_wedge_deg": round(float(cad[1]), 2),
                "D_cup_mm": round(float(cad[2]), 2),
                "T_meta_mm": round(float(cad[3]), 2),
                "Shore_arch_A": round(float(cad[4]), 1),
                "Shore_heel_A": round(float(cad[5]), 1),
                "Shore_fore_A": round(float(cad[6]), 1),
            },
            "biomechanics": biomech,
        }
        if valgus_prob is not None:
            result["clinical_valgus_prob"] = round(valgus_prob, 4)
        if tca_deg is not None:
            result["tca_angle_deg_est"] = round(tca_deg, 2)
        return result
