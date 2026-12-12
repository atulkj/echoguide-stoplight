"""Typed copies of the EchoGuide ASE reference images, for the calculator only.
The site keeps showing the original images; this data is never displayed as the reference itself.
Each row keeps the text exactly as printed ("printed"), plus machine-readable bands parsed from it.
Usage: python3 -I refdata.py  -> writes reference.json
"""
import json, os, re, sys

G = ["normal", "mild", "moderate", "severe"]
LV_SRC = {"img": "lv-size-and-function-1.png", "guideline": "ASE/EACVI 2015 · Chamber Quantification", "topic": "lv-size-and-function"}
LA_SRC = {"img": "la-size-1.png", "guideline": "ASE/EACVI 2015 · Chamber Quantification (Table 4)", "topic": "la-size"}
RVS_SRC = {"img": "rv-size-1.png", "guideline": "ASE 2025 · Right Heart (Table 1)", "topic": "rv-size"}
RVF_SRC = {"img": "rv-function-1.png", "guideline": "ASE 2025 · Right Heart (Table 1)", "topic": "rv-function"}
RA_SRC = {"img": "ra-size-1.png", "guideline": "ASE 2025 · Right Heart (Table 1)", "topic": "ra-size"}

def sexrow(id, label, unit, male, female, **kw):
    return dict(id=id, label=label, unit=unit, sex=True, printed={"M": male.split("|"), "F": female.split("|")}, **kw)

def row(id, label, unit, printed, **kw):
    return dict(id=id, label=label, unit=unit, sex=False, printed={"*": printed.split("|")}, **kw)

TABLES = [
 dict(id="lv", title="LV size, function and mass", src=LV_SRC, grades=G,
      note="Contrast cutoffs printed on the table: 83 mL/m² for women, 98 mL/m² for men.",
      rows=[
  dict(group="LV dimension"),
  sexrow("lvidd", "LV diastolic diameter", "cm", "4.2–5.8|5.9–6.3|6.4–6.8|>6.8", "3.8–5.2|5.3–5.6|5.7–6.1|>6.1"),
  sexrow("lvidd_i", "LV diastolic diameter/BSA", "cm/m²", "2.2–3.0|3.1–3.3|3.4–3.6|>3.6", "2.3–3.1|3.2–3.4|3.5–3.7|>3.7"),
  sexrow("lvids", "LV systolic diameter", "cm", "2.5–4.0|4.1–4.3|4.4–4.5|>4.5", "2.2–3.5|3.6–3.8|3.9–4.1|>4.1"),
  sexrow("lvids_i", "LV systolic diameter/BSA", "cm/m²", "1.3–2.1|2.2–2.3|2.4–2.5|>2.5", "1.3–2.1|2.2–2.3|2.4–2.6|>2.6"),
  dict(group="LV volume"),
  sexrow("lvedv", "LV diastolic volume", "mL", "62–150|151–174|175–200|>200", "46–106|107–120|121–130|>130"),
  sexrow("lvedv_i", "LV diastolic volume/BSA", "mL/m²", "34–74|75–89|90–100|>100", "29–61|62–70|71–80|>80"),
  sexrow("lvesv", "LV systolic volume", "mL", "21–61|62–73|74–85|>85", "14–42|43–55|56–67|>67"),
  sexrow("lvesv_i", "LV systolic volume/BSA", "mL/m²", "11–31|32–38|39–45|>45", "8–24|25–32|33–40|>40"),
  dict(group="LV function"),
  sexrow("lvef", "LV EF", "%", "52–72|41–51|30–40|<30", "54–74|41–53|30–40|<30"),
  dict(group="LV mass by linear method"),
  sexrow("ivsd", "Septal wall thickness", "cm", "0.6–1.0|1.1–1.3|1.4–1.6|>1.6", "0.6–0.9|1.0–1.2|1.3–1.5|>1.5"),
  sexrow("lvpwd", "Posterior wall thickness", "cm", "0.6–1.0|1.1–1.3|1.4–1.6|>1.6", "0.6–0.9|1.0–1.2|1.3–1.5|>1.5"),
  sexrow("lvmass_lin", "LV mass (linear)", "g", "88–224|225–258|259–292|>292", "67–162|163–186|187–210|>210"),
  sexrow("lvmass_lin_i", "LV mass/BSA (linear)", "g/m²", "49–115|116–131|132–148|>148", "43–95|96–108|109–121|>121"),
  dict(group="LV mass by 2D method"),
  sexrow("lvmass_2d", "LV mass (2D)", "g", "96–200|201–227|228–254|>254", "66–150|151–171|172–193|>193"),
  sexrow("lvmass_2d_i", "LV mass/BSA (2D)", "g/m²", "50–102|103–116|117–130|>130", "44–88|89–100|101–112|>112"),
 ]),
 dict(id="la", title="LA volume (and LV EF)", src=LA_SRC, grades=G,
      note="Printed as Table 4: normal ranges and severity partition cutoffs for 2DE-derived LV EF and LA volume. The LV EF column matches the LV table.",
      rows=[
  sexrow("lavi", "Maximum LA volume/BSA", "mL/m²", "16–34|35–41|42–48|>48", "16–34|35–41|42–48|>48"),
 ]),
 dict(id="rv_size", title="RV and RVOT size", src=RVS_SRC, grades=G, rows=[
  dict(group="Chamber dimension"),
  row("rv_basal", "RV diameter basal", "cm", "<4.1|≥4.1 to ≤4.4|>4.4 to ≤4.9|>4.9"),
  row("rv_basal_i", "RV diameter basal index", "cm/m²", "<2.4|≥2.4 to ≤2.6|>2.6 to ≤2.9|>2.9"),
  row("rv_mid", "RV diameter midventricular", "cm", "<3.5|≥3.5 to ≤3.8|>3.8 to ≤4.2|>4.2"),
  row("rv_long", "RV diameter longitudinal", "cm", "<8.2|≥8.2 to ≤8.9|>8.9 to ≤9.6|>9.6"),
  row("rvot_plax", "RVOT PLAX diameter", "cm", "<3.3|≥3.3 to ≤3.5|>3.5 to ≤3.9|>3.9"),
  row("rvot_prox", "RVOT PSAX proximal diameter", "cm", "<3.4|≥3.4 to ≤3.8|>3.8 to ≤4.1|>4.1"),
  row("rvot_distal", "RVOT PSAX distal diameter", "cm", "<2.9|≥2.9 to ≤3.0|>3.0 to ≤3.3|>3.3"),
  row("rvwt", "RV wall thickness (RVWT)", "cm", "<0.5|≥0.5 to ≤0.7|>0.7 to ≤0.9|>0.9"),
  row("rv_esa", "RV end-systolic area", "cm²", "<14|≥14 to ≤16|>16 to ≤19|>19"),
  row("rv_esa_i", "RV end-systolic area index", "cm²/m²", "<8|≥8 to ≤9|>9 to ≤11|>11"),
  row("rv_eda", "RV end-diastolic area", "cm²", "<25|≥25 to ≤28|>28 to ≤32|>32"),
  row("rv_eda_i", "RV end-diastolic area index", "cm²/m²", "<14|≥14 to ≤15|>15 to ≤17|>17"),
  row("rv_3d_esv", "3D end-systolic volume", "mL", "<66|≥66 to ≤77|>77 to ≤89|>89"),
  row("rv_3d_esv_i", "3D end-systolic volume index", "mL/m²", "<41|≥41 to ≤48|>48 to ≤55|>55"),
  row("rv_3d_edv", "3D end-diastolic volume", "mL", "<130|≥130 to ≤150|>150 to ≤170|>170"),
  row("rv_3d_edv_i", "3D end-diastolic volume index", "mL/m²", "<90|≥90 to ≤103|>103 to ≤115|>115"),
  row("pa", "PA diameter", "cm", "<2.5|≥2.5 to ≤3.0|>3.0 to ≤3.5|>3.5"),
 ]),
 dict(id="rv_function", title="RV function and haemodynamics", src=RVF_SRC, grades=G,
      note="Strain: absolute values are shown. Footnote: resting peak TRV of ≥2.9, or ≥2.8 m/s with at least two adjunctive echocardiographic signs, suggests PH.",
      rows=[
  dict(group="RV systolic function"),
  row("tapse", "TAPSE", "cm", ">1.7|≤1.7 to ≥1.3|≤1.3 to >1.0|≤1.0"),
  row("rv_s", "Tissue Doppler S′ velocity", "cm/s", ">9.5|≤9.5 to ≥7.2|≤7.2 to > 5.0|≤5.0"),
  row("rv_mpi_tdi", "Tissue Doppler RV MPI", "", "<0.55|≥0.55 to <0.62|≥0.62 to <0.70|≥0.70"),
  row("rv_mpi_pw", "Pulsed Doppler RV MPI", "", "<0.40|≥0.40 to <0.49|≥0.49 to <0.57|≥0.57"),
  row("rv_fac", "FAC", "%", ">35|≤35 to >29|≤29 to >22|≤22"),
  row("rv_3d_ef", "3D RVEF", "%", ">45|≤45 to <39|≤39 to ≥32|<32",
      override={"mild": "≤45 to >39"},
      issue="Mild is printed “≤45 to <39”, which can't be right as written. We read it as above 39 up to 45, so 39 itself is moderate. Please confirm."),
  row("rv_fws", "RV longitudinal free wall strain (three segment)", "%", ">20|≤20 to <15|<15 to ≥11|<11", absolute=True,
      override={"mild": "≤20 to ≥15"},
      issue="Mild is printed “≤20 to <15”, which can't be right as written. We read it as 15 up to 20. Moderate is printed “<15 to ≥11”. Please confirm."),
  row("rv_gls", "RV longitudinal global strain (six segment)", "%", ">17|≤17 to >13|≤13 to >9|≤9", absolute=True),
  dict(group="RV diastolic function"),
  row("rv_ea", "RV E/A ratio", "", "≥0.8 to <2.0|<0.8|0.8 to 2.1|>2.1", pattern=["Normal", "Impaired relaxation", "Pseudonormal", "Restrictive"],
      issue="Printed as filling patterns (impaired relaxation, pseudonormal, restrictive), not severity grades, and normal overlaps pseudonormal. The calculator will show the matching pattern(s) only, with no normal/abnormal verdict from E/A alone."),
  row("rv_ea_tdi", "RV e′/a′ ratio", "", "≥0.5 to <1.8|≥1.8 to ≤2.1|>2.1 to ≤2.4|≥2.5", precision=1),
  row("rv_e_e", "RV E/e′ ratio", "", "<6.0|≥6.0 to ≤7.3|>7.3 to ≤8.4|≥8.5", precision=1),
  row("rv_dt", "Deceleration time", "ms", "≥120 to ≤230|≥87 to <120|≥57 to <87|≤57", precision=0),
  dict(group="Haemodynamics"),
  row("trv", "TRV maximum", "m/s", "<2.8|≥2.8 to ≤3.1|≥3.2 to ≤3.5|≥3.6", precision=1),
  row("rvsp", "RVSP", "mmHg", "≤34|≥35 to ≤49|≥50 to ≤69|≥70", precision=0),
  row("rap", "RAP", "mmHg", "≥0 to <5|≥5 to <10|≥10 to <15|≥15", extra=["mean 3", "mean 8", "", ""]),
  row("rvot_acct", "RVOT AccT", "ms", ">105|≥80 to ≤105|≥60 to <80|≤60", precision=0),
 ]),
 dict(id="ra", title="RA size", src=RA_SRC, grades=G, rows=[
  dict(group="Chamber dimension"),
  row("ra_major", "RA major dimension", "cm", "<5.4|≥5.4 to ≤5.8|>5.8 to ≤6.3|>6.3"),
  row("ra_minor", "RA minor dimension", "cm", "<4.2|≥4.2 to ≤4.7|>4.7 to ≤5.1|>5.1"),
  row("ra_area", "RA area", "cm²", "<19|≥19 to ≤22|>22 to ≤24|>24"),
  row("ravi_disks", "RAV index (method of disks)", "mL/m²", "<30|≥30 to ≤36|>36 to ≤41|>41"),
  row("ravi_al", "RAV index (area-length method)", "mL/m²", "<33|≥33 to ≤38|>39 to ≤44|>44",
      override={"moderate": ">38 to ≤44"},
      issue="Moderate is printed “>39 to ≤44” while mild ends at ≤38, so 39 itself is in neither column as written. Every other row of the table starts moderate where mild ends, so we read it as above 38 up to 44. Please confirm."),
  row("ra_3d_esvi", "RA end-systolic volume index (3D)", "mL/m²", "<42|≥42 to ≤49|>49 to ≤57|>57"),
  row("ra_3d_edvi", "RA end-diastolic volume index (3D)", "mL/m²", "<20|≥20 to ≤23|>23 to ≤27|>27"),
 ]),
]

# Rule-based references (not banded tables)
RULES = [
 dict(id="ivc_rap", title="IVC and RA pressure", src={"img": "ivc-dimensions-1.png", "guideline": "ASE (EchoGuide IVC table)", "topic": "ivc-dimensions"},
      inputs=[["ivc", "IVC diameter", "cm"], ["ivc_collapse", "Collapse with sniff", "%"]],
      printed=[["IVC <2.1cm, >50% collapse with sniff", "3 (0-5mmHg)"],
               ["IVC <2.1cm, <50% collapse with sniff  /  IVC >2.1cm, >50% collapse with sniff", "8 (5-10mmHg)"],
               ["IVC >2.1cm, <50% collapse with sniff", "15 (10-20mmHg)"]],
      logic="small = IVC ≤2.1 cm; collapses = collapse >50%. small+collapses → 3 (0–5); small+not, or big+collapses → 8 (5–10); big+not → 15 (10–20).",
      issue="The image prints “<2.1 cm” and “>2.1 cm”, so exactly 2.1 cm and exactly 50% aren't covered. We treat 2.1 cm as small (≤2.1, as in the ASE text) and exactly 50% as not collapsing (>50% needed). Please confirm."),
 dict(id="aortic_root_age", title="Normal aortic root diameter by age, sex and BSA", src={"img": "aorta-size-2.jpg", "guideline": "ASE/EACVI 2015 · Thoracic Aorta (Tables 1–2)", "topic": "aorta-size"},
      ages=["15–29", "30–39", "40–49", "50–59", "60–69", "≥70"],
      male={"bsa": 2.0, "mean": [3.3, 3.4, 3.5, 3.6, 3.7, 3.8], "uln": [3.7, 3.8, 3.9, 4.0, 4.1, 4.2]},
      female={"bsa": 1.7, "mean": [2.9, 3.0, 3.2, 3.2, 3.3, 3.4], "uln": [3.3, 3.4, 3.6, 3.6, 3.7, 3.9]},
      logic="Shown for reference only. Since Nov 19 (Atul) the calculator grades the root and ascending aorta from Table 14 (mean + 2 SD) instead of this age/BSA table.",
      issue=""),
 dict(id="aortic_root_mean", title="Aortic root dimensions in normal adults (mean ± SD)", src={"img": "aorta-size-1.png", "guideline": "ASE/EACVI 2015 · Chamber Quantification (Table 14)", "topic": "aorta-size"},
      cols=["Men (cm)", "Women (cm)", "Men (cm/m²)", "Women (cm/m²)"],
      rows=[["Annulus", "2.6 ± 0.3", "2.3 ± 0.2", "1.3 ± 0.1", "1.3 ± 0.1"],
            ["Sinuses of Valsalva", "3.4 ± 0.3", "3.0 ± 0.3", "1.7 ± 0.2", "1.8 ± 0.2"],
            ["Sinotubular junction", "2.9 ± 0.3", "2.6 ± 0.3", "1.5 ± 0.2", "1.5 ± 0.2"],
            ["Proximal ascending aorta", "3.0 ± 0.4", "2.7 ± 0.4", "1.5 ± 0.2", "1.6 ± 0.3"]],
      # Atul, Nov 19: upper limit of normal = mean + 2 SD (absolute values, by sex); severity from Atul's grading table
      uln={"ao_sinus": {"row": "Sinuses of Valsalva", "M": [3.4, 0.3], "F": [3.0, 0.3]},
           "ao_asc": {"row": "Proximal ascending aorta", "M": [3.0, 0.4], "F": [2.7, 0.4]}},
      grade_cm={"moderate": 4.5, "severe": 5.0},
      logic="Aortic root (sinuses of Valsalva) and proximal ascending aorta, absolute diameter (leading edge, end-diastole), graded by sex (Atul, Nov 19). Upper limit of normal = mean + 2 SD: root 4.0 cm men, 3.6 cm women; ascending 3.8 cm men, 3.5 cm women. Below the ULN → not dilated; exactly at the ULN → borderline dilated (Atul, Nov 19). Above the ULN: mild up to 4.4 cm, moderate 4.5–4.9 cm, severe ≥5.0 cm. Without sex: ≥4.5 cm is graded (above both ULNs), below the women's ULN is not dilated, anything between needs sex.",
      issue="Atul's grading table prints mild “up to 4.4” and moderate “4.5–4.9”, so a value such as 4.45 falls between them; the calculator treats everything below 4.5 as mild and below 5.0 as moderate. The annulus, sinotubular junction and indexed values aren't graded."),
 dict(id="aortic_height_index", title="Aortic height index (aortic size ÷ height) and risk", src={"img": "aorta-size-3.jpg", "guideline": "ASE/EACVI 2015 · Thoracic Aorta", "topic": "aorta-size"},
      sizes=[3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0],
      heights=[[55, 1.40], [57, 1.45], [59, 1.50], [61, 1.55], [63, 1.60], [65, 1.65], [67, 1.70], [69, 1.75], [71, 1.80], [73, 1.85], [75, 1.90], [77, 1.95], [79, 2.00], [81, 2.05]],
      grid=[
       ["2.50y","2.86y","3.21o","3.57o","3.93o","4.29r","4.64r","5.00r","5.36r","5.71r"],
       ["2.41g","2.76y","3.10y","3.45o","3.79o","4.14r","4.48r","4.83r","5.17r","5.52r"],
       ["2.33g","2.67y","3.00y","3.33o","3.67o","4.00o","4.33r","4.67r","5.00r","5.33r"],
       ["2.26g","2.58y","2.90y","3.23o","3.55o","3.87o","4.19r","4.52r","4.84r","5.16r"],
       ["2.19g","2.50y","2.81y","3.13y","3.44o","3.75o","4.06o","4.38r","4.69r","5.00r"],
       ["2.12g","2.42g","2.73y","3.03y","3.33o","3.64o","3.94o","4.24r","4.55r","4.85r"],
       ["2.06g","2.35g","2.65y","2.94y","3.24o","3.53o","3.82o","4.12r","4.41r","4.71r"],
       ["2.00g","2.29g","2.57y","2.86y","3.14y","3.43o","3.71o","4.00o","4.29r","4.57r"],
       ["1.94g","2.22g","2.50y","2.78y","3.06y","3.33o","3.61o","3.89o","4.17r","4.44r"],
       ["1.89g","2.16g","2.43g","2.70y","2.97y","3.24o","3.51o","3.78o","4.05o","4.32r"],
       ["1.84g","2.11g","2.37g","2.63y","2.89y","3.16y","3.42o","3.68o","3.95o","4.21r"],
       ["1.79g","2.05g","2.31g","2.56y","2.82y","3.08y","3.33o","3.59o","3.85o","4.10r"],
       ["1.75g","2.00g","2.25g","2.50y","2.75y","3.00y","3.25o","3.50o","3.75o","4.00o"],
       ["1.71g","1.95g","2.20g","2.44y","2.68y","2.93y","3.17y","3.41o","3.66o","3.90o"]],
      zones={"g": "Low risk (~4% per year)", "y": "Moderate risk (~7% per year)", "o": "High risk (~12% per year)", "r": "Severe risk (~18% per year)"},
      cut={"y": 2.44, "o": 3.21, "r": 4.10},
      logic="Index = aortic size (cm) ÷ height (m), rounded to 2 decimals. Low ≤2.43, moderate 2.44–3.20, high 3.21–4.09, severe ≥4.10. These cut-offs were read off the colours and reproduce every one of the 140 cells.",
      issue="The image shows colour zones, not cut-offs. The cut-offs above are inferred from the colours; the build checks them against every cell. Please confirm the colours were read correctly against the image."),
 dict(id="diastology_2025", title="LV diastolic function: grading and LAP estimation", src={"img": "lv-diastology-1.jpg", "guideline": "ASE 2025 · Diastolic Function", "topic": "lv-diastology"},
      printed=[
       ["Step 1: reduced e′ (impaired relaxation)", "e′ septal ≤6 cm/s or lateral ≤7 or average ≤6.5*"],
       ["Step 2: markers of LA/LV remodelling and elevated LAP", "Average E/e′ >14 · LARS ≤18% · E/A ≤0.8* or ≥2 · LAVI >34 mL/m²¶"],
       ["Diastolic dysfunction present if", "e′ reduced & ≥1 Step 2 marker, or e′ preserved but ≥2 Step 2 markers"],
       ["Grading variable 1: reduced e′", "septal ≤6 or lateral ≤7 or average ≤6.5 cm/s*"],
       ["Grading variable 2: increased E/e′", "septal ≥15 or lateral ≥13 or average ≥14"],
       ["Grading variable 3: increased TR velocity", "≥2.8 m/s or PASP ≥35 mmHg"],
       ["All normal", "Normal LAP → Normal DF"],
       ["Reduced e′ only", "E/A ≤0.8 → Normal LAP → Grade 1; E/A >0.8 → LAP markers"],
       ["TR/PASP only, E/e′ only, or any 2 abnormal", "LAP markers"],
       ["3 of the above", "Increased LAP"],
       ["LAP markers", "Pulmonary vein S/D ≤0.67 or LARS ≤18% or LAVI >34 mL/m²; alternatively IVRT ≤70 ms. ≥1 present → Increased LAP; none → Normal LAP. If none available or reliable: supplemental methods"],
       ["Increased LAP", "E/A <2 → Grade 2 (mild/moderate ↑LAP); E/A ≥2 → Grade 3 (marked ↑LAP)"],
       ["Grade 1", "If symptomatic → diastolic exercise echo (printed on the chart; the calculator doesn\u2019t repeat it)"],
       ["Except in", "MAC, MR, MS¶, atrial fibrillation, LVAD, non-cardiac PH, heart transplant, pericardial constriction"],
       ["Footnotes", "* age-specific cutoffs can also be considered for reduced e′ or reduced E/A. ¶ after excluding LA enlargement in athletes, anaemia, AF/flutter and mitral valve disease; LV mass index >95 g/m² (women) or >115 g/m² (men) is another finding consistent with diastolic dysfunction."]],
      cut={"e_sept": 6, "e_lat": 7, "e_avg": 6.5, "ee_sept": 15, "ee_lat": 13, "ee_avg": 14, "ee_avg_step2": 14, "trv": 2.8, "pasp": 35,
           "ea_low": 0.8, "ea_high": 2, "lars": 18, "lavi": 34, "pv_sd": 0.67, "ivrt": 70},
      exceptions=["MAC", "MR", "MS", "atrial fibrillation", "LVAD", "non-cardiac PH", "heart transplant", "pericardial constriction"],
      logic="Followed strictly (Atul, Nov 17): Step 1–2 first — dysfunction present if e′ is reduced with ≥1 Step 2 marker, or e′ is preserved or not available with ≥2. If not present, the result is normal diastolic function and the grading chart is not applied. If present, the grading chart is applied to the measurements entered; one that isn't entered is treated as not available, never as abnormal. LAP markers use whichever of PV S/D, LARS and LAVI are available; IVRT only if none of those is. Normal LAP gives Grade 1 when e′ is reduced; when e′ is not reduced but E/e′ or TR/PASP is increased, the chart doesn't say which grade follows (“Diastolic dysfunction – grade undetermined”). E/A missing where the chart needs it, or no LAP marker available → “Diastolic dysfunction – grade undetermined”. Values are compared exactly as printed.",
      issue="Two readings need confirming: (1) after the LAP-marker box says “None” (normal LAP), we give Grade 1 if e′ is reduced and normal diastolic function if e′ is normal; the chart only draws Normal LAP above both. (2) Step 2 prints average E/e′ “>14” while the grading box prints “≥14”; we use each as printed, so E/e′ of exactly 14 counts for grading but not for the Step 2 screen."),
 dict(id="lv_contrast", title="LV diastolic volume/BSA with contrast", src=LV_SRC, uln={"M": 98, "F": 83},
      logic="Atul, Nov 19: when the visitor marks the study as done with contrast, LV diastolic volume/BSA is compared with the contrast cut-offs printed on the LV table (98 mL/m² men, 83 mL/m² women) instead of the non-contrast bands. At or above the cut-off → “Dilated LV” (the cut-off itself counts as dilated, to be cautious); below → “Normal LV size”. No mild/moderate/severe grade. Nothing else changes with contrast.",
      issue="A value exactly at the cut-off (98 men, 83 women) counts as dilated (Atul, Nov 19). The absolute LVEDV and the other LV rows keep the non-contrast table."),
 dict(id="wase_sv_lln", title="Stroke volume: WASE lower limits of normal (Doppler)",
      src={"guideline": "WASE Normal Values Study: Patel et al., J Am Soc Echocardiogr 2021;34:1077–85 (Table 3), doi:10.1016/j.echo.2021.05.012", "topic": "lv-size-and-function"},
      age_bands=[40, 65],   # 18–40, 41–65, >65 years
      svi={"M": [27.3, 24.6, 24.3], "F": [25.5, 24.2, 23.5]}, sv={"M": [48.2, 45.1, 47.4], "F": [37.2, 42.1, 37.6]},
      logic="Atul, Nov 24: EchoGuide doesn't calculate stroke volume; the report's SV/SVi are shown as printed. An SVi (or, with no BSA, an SV) below the WASE Doppler lower limit of normal (2.5th percentile) for the sex and age group is flagged “below the WASE lower limit of normal (Doppler)”. Without age, the lowest limit for the sex is used (SVi 24.3 men, 23.5 women; SV 45.1 / 37.2 mL); without sex, the lower of the two. No upper limit (WASE gives none). Not an ASE guideline range: WASE is a reference study published in JASE.",
      issue="Not from an ASE guideline image. The report's SV is assumed to be Doppler (LVOT); 2D and 3D limits differ (2D is about 26% lower). Under 18 years: no comparison."),
 dict(id="lv_geometry", title="LV geometry", src={"img": "lv-size-and-function-2.jpg", "guideline": "ASE/EACVI 2015 · Chamber Quantification", "topic": "lv-size-and-function"},
      logic="RWT = 2 × posterior wall thickness ÷ LV diastolic diameter. RWT >0.42 = increased. LV mass index >95 g/m² (women) or >115 g/m² (men) = increased. Normal mass + normal RWT → normal geometry; normal mass + RWT >0.42 → concentric remodelling; increased mass + RWT >0.42 → concentric hypertrophy; increased mass + RWT ≤0.42 → eccentric hypertrophy.",
      issue="The figure's mass thresholds (95/115) match the linear-method mass index in the LV table, so geometry uses the linear-method LV mass index."),
]

OPS = {">": ("lo", False), "≥": ("lo", True), "<": ("hi", False), "≤": ("hi", True)}
def parse(s):
    s = s.strip().replace(" ", " ")
    m = re.fullmatch(r"([\d.]+)\s*[–-]\s*([\d.]+)", s) or re.fullmatch(r"([\d.]+) to ([\d.]+)", s)
    if m:
        a, b = m.groups()
        dec = max(len(a.split(".")[1]) if "." in a else 0, len(b.split(".")[1]) if "." in b else 0)
        lo, hi = sorted([float(a), float(b)])          # some tables print ranges high-to-low (e.g. 0.85-0.66)
        return {"lo": lo, "loInc": True, "hi": hi, "hiInc": True, "round": dec}
    band = {}
    for part in s.split(" to "):
        m = re.fullmatch(r"([<>≤≥])\s*([\d.]+)", part.strip())
        if not m: raise ValueError(f"can't parse {s!r}")
        side, inc = OPS[m.group(1)]
        if side in band: raise ValueError(f"two {side} bounds in {s!r}")
        band[side] = float(m.group(2)); band[side + "Inc"] = inc
    return band

def build():
    out = {"tables": [], "rules": RULES}
    for t in TABLES:
        T = {k: v for k, v in t.items() if k != "rows"}; T["rows"] = []
        for r in t["rows"]:
            if "group" in r: T["rows"].append(r); continue
            R = dict(r); R["bands"] = {}
            for sx, cells in r["printed"].items():
                bands = []
                for gi, cell in enumerate(cells):
                    g = t["grades"][gi]
                    src = r.get("override", {}).get(g, cell)
                    b = parse(src); b["grade"] = g; b["printed"] = cell.strip()
                    if src != cell: b["read_as"] = src
                    if "precision" in r: b["round"] = r["precision"]
                    bands.append(b)
                R["bands"][sx] = bands
            T["rows"].append(R)
        out["tables"].append(T)
    # verify aortic height index cut-offs against every cell
    ahi = next(x for x in RULES if x["id"] == "aortic_height_index")
    bad = []
    for i, (inch, h) in enumerate(ahi["heights"]):
        for j, size in enumerate(ahi["sizes"]):
            cell = ahi["grid"][i][j]; v, col = float(cell[:-1]), cell[-1]
            if abs(round(size / h, 2) - v) > 0.011: bad.append(f"value {cell} at {h} m/{size} cm (calc {size/h:.3f})")
            z = "r" if v >= 4.10 else "o" if v >= 3.21 else "y" if v >= 2.44 else "g"
            if z != col: bad.append(f"zone {cell} at {h} m/{size} cm → {z}")
    if bad: print("AHI check FAILED:", *bad, sep="\n  "); sys.exit(1)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from valvedata import build_valves
    out["valves"] = build_valves(parse)
    return out

if __name__ == "__main__":
    data = build()
    json.dump(data, open(sys.argv[1] if len(sys.argv) > 1 else "reference.json", "w"), ensure_ascii=False, indent=1)
    n = sum(1 for t in data["tables"] for r in t["rows"] if "id" in r)
    nv = sum(len(v.get("rows", [])) for v in data["valves"])
    print(f"{len(data['tables'])} tables, {n} measurements, {len(data['rules'])} rule-based references; aortic height index cut-offs match all 140 cells; {len(data['valves'])} valve lesions, {nv} valve rows")
