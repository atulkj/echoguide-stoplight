"""Typed copies of the EchoGuide valve images (batch 2), for the calculator only.
Each lesion: per-parameter rows (graded one by one), plus how they are combined:
  method "zoghbi"  : specific mild/severe criteria (>=4 definitive), else quantitative grade (ASE 2017/2024 flowcharts)
  method "most"    : "meets most specific criteria", else VC / quantitative (TR, PR flowcharts)
  method "favour"  : no flowchart; summarise which grade the parameters favour
  method "pav"     : prosthetic aortic jet-contour + DVI flowchart (velocity > 3 m/s)
  method "ms"      : EchoGuide's own limits for mitral stenosis; "Consider …" only, never a definite grade
  method "findings": list of findings; any/how many present (TS, prosthetic TV, prosthetic MR Table 12); with "lean_one" one finding
                     alone only reads "Consider …" and findings that disagree get no grade (TS)
Criteria: {"t": printed text, "id": input, "op": "<"|"<="|">"|">="|"==", "v": value} or {"t", "derived": name} or {"t", "any": [...]}.
"""

ASE17_REG = "ASE 2017 · Valvular Regurgitation"
ASE24_PROS = "ASE 2024 · Prosthetic Valves"
STEN = "Stenosis tables on EchoGuide (link: ASE 2017 · Valvular Regurgitation)"

def r(id, label, unit, cells, **kw):
    """cells: list of (grade, printed) or (grade, printed, read_as)."""
    return dict(id=id, label=label, unit=unit, cells=cells, **kw)

def c(t, id=None, op=None, v=None, **kw):
    d = {"t": t}
    if id: d.update(id=id, op=op, v=v)
    d.update(kw)
    return d

REG_LABELS = {"mild": "Mild", "mod_low": "Moderate (mild–moderate)", "mod_high": "Moderate (moderate–severe)", "moderate": "Moderate", "severe": "Severe"}
REG_TONE = {"mild": "mild", "mod_low": "moderate", "mod_high": "moderate", "moderate": "moderate", "severe": "severe"}
PROS_LABELS = {"normal": "Normal", "possible": "Possible stenosis", "significant": "Suggests significant stenosis"}
PROS_TONE = {"normal": "normal", "possible": "moderate", "significant": "severe"}

VALVES = [
 dict(id="as", title="Aortic stenosis", topic="aortic-stenosis", img=0, guideline=STEN, src_title="Table 3 · Recommendations for grading of AS severity",
      method="favour",
      labels={"sclerosis": "No AS (aortic sclerosis column)", "mild": "Mild", "moderate": "Moderate", "severe": "Severe"},
      tone={"sclerosis": "normal", "mild": "mild", "moderate": "moderate", "severe": "severe"},
      grades=["sclerosis", "mild", "moderate", "severe"],
      rows=[
   r("av_vmax", "Peak velocity", "m/s", [("sclerosis", "≤2.5 m/s", "≤2.5"), ("mild", "2.6–2.9"), ("moderate", "3.0–4.0"), ("severe", "≥4.0")]),
   r("av_meangrad", "Mean gradient", "mmHg", [("mild", "<20"), ("moderate", "20–40"), ("severe", "≥40")]),
   r("ava", "AVA", "cm²", [("mild", "> 1.5", ">1.5"), ("moderate", "1.0–1.5"), ("severe", "<1.0")]),
   r("avai", "Indexed AVA", "cm²/m²", [("mild", ">0.85"), ("moderate", "0.60–0.85"), ("severe", "<0.6")]),
   r("av_vr", "Velocity ratio", "", [("mild", "> 0.50", ">0.50"), ("moderate", "0.25–0.50"), ("severe", "<0.25")]),
      ],
      notes=["The AS table has no flowchart. EchoGuide’s own rule: the higher column of peak velocity and mean gradient decides, and one of them is enough. When they are not severe and the AVA is ≤1 cm² or the indexed AVA ≤0.6 cm²/m², the ESC/EACTS 2025 flowchart’s low-gradient side is followed (SVi ≤35 mL/m², then LVEF ≥50%). Without a velocity or gradient, a grade needs at least two parameters that agree."],
      issue="Peak velocity 4.0 m/s and mean gradient 40 mmHg are printed in both moderate and severe; for the overall grade the higher column (severe, printed ≥) is used. Velocity ratio uses the VTI ratio (DVI) if LVOT and AV VTI are given, otherwise LVOT/AV peak velocity."),

 dict(id="ar", title="Aortic regurgitation", topic="aortic-regurgitation", img=0, img_table=1, guideline=ASE17_REG,
      src_title="Algorithm (chronic AR by Doppler) and Table 11 · Grading the severity of chronic AR",
      method="zoghbi", labels=REG_LABELS, tone=REG_TONE,
      rows=[
   r("ar_vcw", "Vena contracta width", "cm", [("mild", "<0.3"), ("moderate", "0.3-0.6"), ("severe", ">0.6")]),
   r("ar_jet_lvot", "Jet width/LVOT width, central jets", "%", [("mild", "<25"), ("mod_low", "25-45"), ("mod_high", "46-64"), ("severe", "≥65")]),
   r("ar_jet_csa", "Jet CSA/LVOT CSA, central jets", "%", [("mild", "<5"), ("mod_low", "5-20"), ("mod_high", "21-59"), ("severe", "≥60")]),
   r("ar_pht", "Jet deceleration (PHT)", "ms", [("mild", "Slow, >500", ">500"), ("moderate", "Medium, 500-200", "200-500"), ("severe", "Steep, <200", "<200")]),
   r("ar_rvol", "Regurgitant volume", "mL/beat", [("mild", "<30"), ("mod_low", "30-44"), ("mod_high", "45-59"), ("severe", "≥60")], quant=True),
   r("ar_rf", "Regurgitant fraction", "%", [("mild", "<30"), ("mod_low", "30-39"), ("mod_high", "40-49"), ("severe", "≥50")], quant=True),
   r("ar_eroa", "EROA", "cm²", [("mild", "<0.10"), ("mod_low", "0.10-0.19"), ("mod_high", "0.20-0.29"), ("severe", "≥0.30")], quant=True),
      ],
      mild=[c("VC width < 0.3 cm", "ar_vcw", "<", 0.3), c("Central jet, width < 25% of LVOT", "ar_jet_lvot", "<", 25),
            c("Small or no flow convergence", "ar_conv", "==", 1), c("Soft or incomplete jet by CW", "ar_cw", "==", 1),
            c("PHT > 500 ms", "ar_pht", ">", 500), c("Normal LV size", derived="lv_size_normal")],
      severe=[c("Flail valve", "ar_flail", "==", 1), c("VC width > 0.6 cm", "ar_vcw", ">", 0.6), c("Central jet, width ≥ 65% of LVOT", "ar_jet_lvot", ">=", 65),
              c("Large flow convergence", "ar_conv", "==", 3), c("PHT < 200 ms", "ar_pht", "<", 200),
              c("Prominent holodiastolic flow reversal in the descending aorta", "ar_reversal", "==", 3), c("Enlarged LV with normal function", derived="lv_enlarged_normal_fn")],
      quant_map={"mild": "Grade I", "mod_low": "Grade II", "mod_high": "Grade III", "severe": "Grade IV"}, grade3_upgrade="3 specific criteria for severe AR",
      notes=["Flowchart footnote: beware of limitations of colour flow assessment in eccentric AR jets; volumetric quantitation and integration of other parameters is advised."],
      issue="Each specific criterion counts only when its measurement or finding is given; LV size comes from the LV results. Quantitative grade: RVol, RF and EROA each graded; if they disagree, no grade is given, unless ≥4 definitive criteria for severe stand with values on the same side, or Grade III and IV both lead to severe (Nov 17)."),

 dict(id="mr", title="Mitral regurgitation", topic="mitral-regurgitation", img=0, img_table=1, guideline=ASE17_REG,
      src_title="Algorithm (chronic MR by Doppler) and Table 8 · Grading the severity of chronic MR",
      method="zoghbi", labels=REG_LABELS, tone=REG_TONE,
      rows=[
   r("mr_vcw", "Vena contracta width", "cm", [("mild", "<0.3"), ("moderate", "Intermediate", "≥0.3 to <0.7"), ("severe", "≥0.7 (>0.8 for biplane)", "≥0.7")]),
   r("mr_eroa", "EROA, 2D PISA", "cm²", [("mild", "<0.20"), ("mod_low", "0.20-0.29"), ("mod_high", "0.30-0.39"), ("severe", "≥0.40")], quant=True),
   r("mr_rvol", "Regurgitant volume", "mL", [("mild", "<30"), ("mod_low", "30-44"), ("mod_high", "45-59"), ("severe", "≥ 60", "≥60")], quant=True),
   r("mr_rf", "Regurgitant fraction", "%", [("mild", "< 30", "<30"), ("mod_low", "30-39"), ("mod_high", "40-49"), ("severe", "≥50")], quant=True),
      ],
      mild=[c("Small, narrow central jet", "mr_jet", "==", 1), c("VCW ≤ 0.3 cm", "mr_vcw", "<=", 0.3),
            c("PISA radius absent or ≤ 0.3 cm at Nyquist 30-40 cm/s", "pisa_r", "<=", 0.3, nyquist=True), c("Mitral A wave dominant inflow", derived="mv_a_dominant"),
            c("Soft or incomplete jet by CW Doppler", "mr_cw", "==", 1), c("Normal LV and LA size", derived="lv_la_normal")],
      severe=[c("Flail leaflet", "mr_flail", "==", 1), c("VCW ≥ 0.7 cm", "mr_vcw", ">=", 0.7), c("PISA radius ≥ 1.0 cm at Nyquist 30-40 cm/s", "pisa_r", ">=", 1.0, nyquist=True),
              c("Central large jet > 50% of LA area", "mr_jet", "==", 3), c("Pulmonary vein systolic flow reversal", "mr_pv", "==", 3), c("Enlarged LV with normal function", derived="lv_enlarged_normal_fn")],
      quant_map={"mild": "Grade I", "mod_low": "Grade II", "mod_high": "Grade III", "severe": "Grade IV"}, grade3_upgrade="3 specific criteria for severe MR or elliptical orifice",
      upgrade_also=c("Elliptical orifice", "mr_elliptical", "==", 1),
      notes=["Flowchart footnote: beware of underestimation of MR severity in eccentric, wall-impinging jets; quantitation is advised.",
             "All values for EROA by PISA assume holosystolic MR; single-frame EROA by PISA and VCW overestimate non-holosystolic MR.",
             "Regurgitant volume for severe MR may be lower in low-flow conditions; EROA ≥0.40 may be lower in secondary MR with an elliptical orifice."],
      issue="Table 8 prints mild VCW as “<0.3” and moderate as “Intermediate”; the flowchart's mild criterion is “≤0.3”. We grade the VCW row as <0.3 mild, 0.3–<0.7 moderate, ≥0.7 severe, and use ≤0.3 for the mild criterion. Mitral A-wave dominance = E/A <1."),

 dict(id="tr", title="Tricuspid regurgitation", topic="tricuspid-regurgitation", img=0, img_table=1, guideline=ASE17_REG,
      src_title="Algorithm (chronic TR by Doppler) and Table 14 · Grading the severity of chronic TR",
      method="most", labels=REG_LABELS, tone=REG_TONE,
      rows=[
   r("tr_vcw", "Vena contracta width", "cm", [("mild", "<0.3"), ("moderate", "0.3-0.69"), ("severe", "≥0.7")], quant=True),
   r("tr_pisa_r", "PISA radius", "cm", [("mild", "≤0.5"), ("moderate", "0.6-0.9"), ("severe", ">0.9")]),
   r("tr_jet_area", "Colour flow jet area", "cm²", [("severe", ">10")], only="severe"),
   r("tr_eroa", "EROA", "cm²", [("mild", "<0.20"), ("moderate", "0.20-0.39"), ("severe", "≥0.40")], quant=True),
   r("tr_rvol", "Regurgitant volume (2D PISA)", "mL", [("mild", "<30"), ("moderate", "30-44"), ("severe", "≥45")], quant=True),
   r("ivc", "Inferior vena cava diameter", "cm", [("mild", "Normal < 2 cm", "<2"), ("moderate", "Normal or mildly dilated 2.1- 2.5 cm", "2.1-2.5"), ("severe", "Dilated > 2.5 cm", ">2.5")], context=True),
   r("tv_e", "Tricuspid inflow E velocity", "m/s", [("severe", "E-wave >1.0 m/sec", ">1.0")], only="severe", context=True),
      ],
      mild=[c("Thin, small central color jet", "tr_jet", "==", 1), c("VC width <0.3 cm", "tr_vcw", "<", 0.3), c("PISA Radius <0.4 cm at Nyquist 30-40 cm/s", "tr_pisa_r", "<", 0.4, nyquist=True),
            c("Incomplete or faint CW jet", "tr_cw", "==", 1), c("Systolic dominant Hepatic vein flow", "tr_hv", "==", 1), c("Tricuspid A-wave dominant inflow", "tr_inflow", "==", 1),
            c("Normal RV/RA", derived="rv_ra_normal")],
      severe=[c("Dilated annulus with no valve coaptation or flail leaflet", "tr_flail", "==", 1), c("Large central jet > 50% of RA", "tr_jet", "==", 3), c("VC width ≥ 0.7 cm", "tr_vcw", ">=", 0.7),
              c("PISA radius > 0.9 cm at Nyquist 30-40cm/s", "tr_pisa_r", ">", 0.9, nyquist=True), c("Dense, triangular CW jet or sine wave pattern", "tr_cw", "==", 3),
              c("Systolic reversal of Hepatic vein flow", "tr_hv", "==", 3), c("Dilated RV with preserved function", derived="rv_dilated_preserved")],
      most="more than half",
      notes=["Flowchart footnote: clinical experience in quantitation of TR is much less than with mitral and aortic regurgitation."],
      issue="(1) “Meets most specific criteria” = more than half: 4 of the 7 listed (Atul, Nov 16). (2) The flowchart boxes print EROA 0.2–0.4 moderate and >0.4 severe, while Table 14 prints 0.20–0.39 and ≥0.40; we use Table 14 throughout, so 0.40 is severe. (3) IVC: the table prints <2 cm and 2.1–2.5 cm, so 2.0 cm falls in a gap (reported as such)."),

 dict(id="pr", title="Pulmonic regurgitation", topic="pulmonic-regurgitation", img=0, guideline=ASE17_REG,
      src_title="Algorithm (chronic PR by colour Doppler)",
      method="most", labels=REG_LABELS, tone=REG_TONE,
      rows=[
   r("pr_jet_annulus", "Jet width/annulus", "%", [("severe", "≥ 70%", "≥70")], only="severe"),
   r("pr_pht", "PR pressure half-time", "ms", [("severe", "PHT < 100 ms", "<100")], only="severe"),
   r("pr_rf", "Regurgitant fraction", "%", [("mild", "RF <20%", "<20"), ("moderate", "RF 20-40%", "20-40"), ("severe", "RF >40%", ">40")], quant=True),
      ],
      mild=[c("Small Jet, with narrow width", "pr_jet", "==", 1), c("Soft or faint CW jet", "pr_cw", "==", 1), c("Slow deceleration time", "pr_decel", "==", 1), c("Normal RV Size", derived="rv_size_normal")],
      severe=[c("Jet width/Annulus ≥ 70%", "pr_jet_annulus", ">=", 70), c("Dense jet, PHT < 100 ms", "pr_pht", "<", 100), c("Early termination of PR flow", "pr_early_term", "==", 1),
              c("Diastolic flow reversal in PA branches", "pr_pa_reversal", "==", 1), c("Dilated RV with NL function", derived="rv_dilated_preserved")],
      most="more than half",
      notes=["Flowchart footnote: clinical experience in quantitation of PR is sparse."],
      issue="“Meets most specific criteria” = more than half: 3 of the 4 mild, or 3 of the 5 severe (Atul, Nov 16)."),

 dict(id="ms", title="Mitral stenosis", topic="mitral-stenosis", img=0,
      guideline="Severe limits: ACC/AHA 2020 · Valvular Heart Disease and ASE 2023 · Rheumatic Heart Disease; the gradient limit is EchoGuide’s own",
      src_title="The limits EchoGuide uses (its own rule), not the columns of the 2009 figure",
      # Atul, Dec 25, 2026: "i think we should only report consider severe MS if Mitral valve area ≤1.5 cm2 or Diastolic pressure
      # half-time ≥150 ms is present (newest guidelines). And then if MG is 5 or more we flag consider mitral stenosis (assuming the
      # other measurements are not in severe range)". No definite grade, no PA pressure, no valve area worked out from the half-time.
      method="ms", labels={"severe": "Severe", "flag": "Flagged"}, tone={"severe": "severe", "flag": "flag"},
      rows=[
   r("mva", "Valve area", "cm²", [("severe", "≤1.5")], only="severe"),
   r("mv_pht", "Pressure half-time", "ms", [("severe", "≥150")], only="severe"),
   r("ms_meangrad", "Mean gradient", "mmHg", [("flag", "≥5")], only="flag"),
      ],
      # the published figure as printed: shown on the reference card, never used to grade
      figure={"title": "The figure: 2009 EAE/ASE table, not used by EchoGuide", "cols": ["Mild", "Moderate", "Severe"],
              "rows": [["Valve area", "cm²", ">1.5", "1.0–1.5", "<1.0"], ["Mean gradient", "mmHg", "<5", "5–10", ">10"],
                       ["Pulmonary artery pressure", "mmHg", "<30", "30–50", ">50"]],
              "note": "Footnote of the figure: at heart rates between 60 and 80 bpm in sinus rhythm."},
      notes=["EchoGuide’s own rule: mitral stenosis gets no definite grade. A valve area of 1.5 cm² or less, or a pressure half-time of 150 ms or more, is enough for “Consider severe”. Otherwise a mean gradient of 5 mmHg or more gives “Consider mitral stenosis”.",
             "1.5 cm² and 150 ms are the limits for severe in ACC/AHA 2020 and ASE 2023. The figure is the 2009 table, whose columns differ.",
             "The mean gradient is meant for heart rates between 60 and 80 bpm in sinus rhythm; EchoGuide doesn’t check this."],
      issue="EchoGuide’s own rule (Atul, Dec 25, 2026), in place of the 2009 columns shown in the figure: one severe value is enough, the pulmonary artery pressure doesn’t count, and no valve area is calculated from the pressure half-time."),

 dict(id="ts", title="Tricuspid stenosis", topic="tricuspid-stenosis", img=0, guideline=STEN, src_title="Findings of haemodynamically significant tricuspid stenosis",
      method="findings", verdict_yes="Consistent with haemodynamically significant TS", verdict_no="No specific finding of significant TS",
      # Atul, Dec 25, 2026 (EchoGuide's own rule): one finding alone, and findings that disagree get no grade
      lean_one="Consider significant tricuspid stenosis",
      findings=[c("Mean pressure gradient ≥5 mmHg", "ts_meangrad", ">=", 5), c("Inflow time–velocity integral >60 cm", "ts_vti", ">", 60),
                c("T½ ≥190 ms", "ts_pht", ">=", 190), c("Valve area by continuity equation ≤1 cm²", "ts_area", "<=", 1)],
      supportive=[c("Enlarged right atrium ≥moderate", derived="ra_moderate_plus"), c("Dilated inferior vena cava", derived="ivc_dilated")],
      notes=[], issue="The image has no title. One specific finding alone reads “Consider significant tricuspid stenosis”, two or more with none against it are consistent with significant TS, and a value on the other side of its limit gives no grade (EchoGuide’s own rule; Atul, Dec 25, 2026). “Dilated IVC” is taken as >2.1 cm, as in the IVC/RA pressure table."),

 dict(id="pav", title="Prosthetic aortic valve", topic="prosthetic-av-stenosis", img=0, img_table=1, guideline=ASE24_PROS,
      src_title="Table 5 · Doppler parameters of prosthetic aortic valves, and the jet velocity >3 m/s flowchart",
      method="pav", labels=PROS_LABELS, tone=PROS_TONE,
      rows=[
   r("pav_at", "Acceleration time", "ms", [("normal", "<80"), ("possible", "80-100"), ("significant", ">100")], flow="contour"),
   r("pav_at_et", "Acceleration time/LV ejection time", "", [("normal", "<0.32"), ("possible", "0.32-0.37"), ("significant", ">0.37")], flow="contour"),
   r("pav_vmax", "Peak velocity", "m/s", [("normal", "<3"), ("possible", "3-4"), ("significant", "≥4")], precision=1, flow="dependent"),
   r("pav_meangrad", "Mean gradient (SAVR)", "mmHg", [("normal", "<20"), ("possible", "20-34"), ("significant", "≥35")], flow="dependent"),
   r("pav_dvi", "DVI (SAVR)", "", [("normal", ">0.35"), ("possible", "0.25-0.35"), ("significant", "<0.25")], flow="independent"),
      ],
      algo={"early": {"at": 100, "at_et": 0.37}, "dvi_normal": 0.30, "dvi_low": 0.25},
      notes=["Significant stenosis should meet at least one flow-dependent (velocity, mean gradient) and one flow-independent (EOA or DVI) parameter.",
             "Valve stenosis is further substantiated by EOA compared with reference values for the same valve type and size. TAVI change-from-baseline criteria aren't calculated here."],
      issue="(1) The flowchart (used when peak velocity >3 m/s) uses DVI ≥0.30 / 0.29–0.25 / <0.25, while Table 5 uses >0.35 / 0.25–0.35 / <0.25; each is used as printed in its own place. (2) The flowchart doesn't draw early peak with DVI <0.25, or late peak with DVI ≥0.30; those give “not covered by the flowchart”. (3) Early peak = AT <100 ms and/or AT/ET <0.37 (whichever is given)."),

 dict(id="par", title="Prosthetic aortic regurgitation", topic="prosthetic-aortic-regurgitation", img=0, guideline=ASE24_PROS, src_title="Prosthetic aortic regurgitation flowchart",
      method="zoghbi", labels={"mild": "Mild", "moderate": "Moderate", "severe": "Severe"}, tone={"mild": "mild", "moderate": "moderate", "severe": "severe"},
      rows=[
   r("par_rvol", "Regurgitant volume", "mL", [("mild", "RVol < 30 mL", "<30"), ("moderate", "RVol 30 - 59 mL", "30-59"), ("severe", "RVol ≥ 60 mL", "≥60")], quant=True),
   r("par_rf", "Regurgitant fraction", "%", [("mild", "RF < 30%", "<30"), ("moderate", "RF 30 - 49%", "30-49"), ("severe", "RF ≥ 50%", "≥50")], quant=True),
   r("par_eroa", "EROA", "cm²", [("mild", "EROA <0.1 cm²", "<0.1"), ("moderate", "EROA 0.10 - 0.29 cm²", "0.10-0.29"), ("severe", "EROA ≥ 0.3 cm²", "≥0.3")], quant=True),
      ],
      mild=[c("VC width < 0.3 cm", "par_vcw", "<", 0.3), c("VCA < 0.10 cm²", "par_vca", "<", 0.10), c("Central jet: Jet width/LVOT ≤ 25%", "par_jet_lvot", "<=", 25),
            c("Circumferential extent <10%", "par_circ", "<", 10), c("Small or no flow convergence", "par_conv", "==", 1), c("PHT > 500 ms", "par_pht", ">", 500),
            c("No or brief diastolic flow reversal in the descending aorta", "par_reversal", "==", 1)],
      severe=[c("VC width > 0.6 cm", "par_vcw", ">", 0.6), c("VCA ≥ 0.30 cm²", "par_vca", ">=", 0.30), c("Central jet: jet width/LVOT ≥ 65%", "par_jet_lvot", ">=", 65),
              c("Circumferential VC extent ≥ 30%", "par_circ", ">=", 30), c("Large flow convergence", "par_conv", "==", 3), c("PHT < 200 ms", "par_pht", "<", 200),
              c("Prominent holodiastolic flow reversal in the descending aorta", "par_reversal", "==", 3)],
      quant_map={"mild": "Mild range", "moderate": "Moderate range", "severe": "Severe range"}, grade3_upgrade="3 specific criteria for severe AR", upgrade_from="moderate",
      notes=["Flowchart footnotes: beware of eccentric AR jets for colour Doppler (jet width is not used and VC may be difficult to ascertain). Regurgitant volume for severe AR may be lower in low-flow conditions."],
      issue="The quantitative box here is a single moderate range (RVol 30–59, RF 30–49%, EROA 0.10–0.29); moderate plus 3 specific severe criteria is upgraded to severe, as drawn."),

 dict(id="pmv", title="Prosthetic mitral valve function", topic="prosthetic-mitral-stenosis", img=0, guideline=ASE24_PROS, src_title="Table 8 · Doppler parameters of prosthetic mitral valve function",
      method="favour", majority=True, labels=PROS_LABELS, tone=PROS_TONE,
      rows=[
   r("pmv_vmax", "Peak velocity", "m/s", [("normal", "<1.9"), ("possible", "1.9-2.5"), ("significant", "≥2.5")]),
   r("pmv_meangrad", "Mean gradient", "mmHg", [("normal", "≤5"), ("possible", "6-10"), ("significant", ">10")]),
   r("pmv_vti_ratio", "VTI PrMV/VTI LVO", "", [("normal", "<2.2"), ("possible", "2.2-2.5"), ("significant", ">2.5")]),
   r("pmv_eoa", "EOA", "cm²", [("normal", "≥2.0"), ("possible", "1-2"), ("significant", "<1")], precision=1),
   r("pmv_pht", "PHT", "ms", [("normal", "<130"), ("possible", "130-200"), ("significant", ">200")]),
      ],
      notes=["Best specificity for normality or abnormality is seen if the majority of the parameters listed are normal or abnormal, respectively.",
             "Table footnotes: slightly higher cut-offs may be seen in some bioprosthetic valves; abnormal values may also reflect increased flow, increased heart rate or PPM.",
             "Peak velocity, mean gradient and the VTI ratio are also abnormal with significant prosthetic MR."],
      issue="Peak velocity 2.5 m/s and EOA 2.0 cm² are printed in two columns, so those exact values are on the boundary. Values between printed ranges (e.g. mean gradient 5.5) aren't rounded into a column (Nov 17). Peak velocity 2.5 sits in both abnormal columns, so it counts as abnormal for the majority rule."),

 dict(id="pmr", title="Prosthetic mitral regurgitation", topic="prosthetic-mitral-regurgitation", img=1, img_table=0, guideline=ASE24_PROS,
      src_title="Table 12 (mechanical valves with normal PHT) and the prosthetic MR flowchart",
      method="zoghbi", labels={"mild": "Mild", "moderate": "Moderate", "severe": "Severe"}, tone={"mild": "mild", "moderate": "moderate", "severe": "severe"},
      rows=[
   r("pmr_rvol", "Regurgitant volume", "mL", [("mild", "RVol < 30 mL", "<30"), ("moderate", "RVol 30-59 mL", "30-59"), ("severe", "RVol ≥ 60 mL", "≥60")], quant=True),
   r("pmr_rf", "Regurgitant fraction", "%", [("mild", "RF < 30%", "<30"), ("moderate", "RF 30-49%", "30-49"), ("severe", "RF ≥ 50%", "≥50")], quant=True),
   r("pmr_eroa", "EROA", "cm²", [("mild", "EROA < 0.2 cm²", "<0.2"), ("moderate", "EROA 0.2-0.39 cm²", "0.2-0.39"), ("severe", "EROA ≥ 0.4 cm²", "≥0.4")], quant=True),
      ],
      mild=[c("Small, narrow central jet", "pmr_jet", "==", 1), c("VCW ≤ 0.3 cm", "pmr_vcw", "<=", 0.3), c("VCA < 0.2 cm²", "pmr_vca", "<", 0.2),
            c("PISA radius absent or ≤ 0.3 cm at Nyquist 30-40 cm/s", "pmr_pisa_r", "<=", 0.3, nyquist=True), c("Mitral A wave dominant inflow", derived="mv_a_dominant"),
            c("Soft or incomplete jet by CW Doppler", "pmr_cw", "==", 1)],
      severe=[c("Valve dehiscence, incomplete occluder closure, bioprosthetic flail leaflet", "pmr_dehiscence", "==", 1),
              c("VCW ≥ 0.7 cm or ≥ 2 moderate jets", any=[{"id": "pmr_vcw", "op": ">=", "v": 0.7}, {"id": "pmr_multi", "op": "==", "v": 1}]),
              c("VCA (1 or 2 jets) ≥ 0.4 cm²", "pmr_vca", ">=", 0.4), c("PISA radius ≥ 1.0 cm at Nyquist 30-40 cm/s", "pmr_pisa_r", ">=", 1.0, nyquist=True),
              c("Central large jet > 50% of LA area", "pmr_jet", "==", 3), c("Pulmonary vein systolic flow reversal", "pmr_pv", "==", 3)],
      quant_map={"mild": "Mild range", "moderate": "Moderate range", "severe": "Severe range"}, grade3_upgrade="3 specific criteria for severe MR", upgrade_from="moderate",
      table12=[c("Peak mitral velocity ≥1.9 m/sec", "pmv_vmax", ">=", 1.9), c("VTI PrMV/VTI LVOT ≥ 2.5", "pmv_vti_ratio", ">=", 2.5),
               c("Mean gradient ≥ 5 mm Hg", "pmv_meangrad", ">=", 5), c("Maximal TR jet velocity >3 m/sec", "trv", ">", 3)],
      notes=["Flowchart footnote: beware of underestimation of MR severity by colour Doppler on TTE because of flow masking, particularly in mechanical valves, and in eccentric wall-impinging jets.",
             "EROA by PISA may overestimate severity if the PISA is ovoid, constrained by the LV wall. Regurgitant volume cut-offs for severe MR may be lower in low-flow conditions."],
      issue="Table 12 applies to mechanical valves with a normal PHT; the calculator lists which of its four measurable findings are present (the two descriptive ones aren't scored). When both peak velocity and VTI ratio are raised with a normal PHT, the table notes specificity close to 100%."),

 dict(id="ptv", title="Prosthetic tricuspid valve", topic="tricuspid-prosthesis", img=0, guideline=ASE24_PROS, src_title="Table 15 · Doppler parameters of prosthetic tricuspid valve function",
      method="findings", verdict_yes="Beyond the Table 15 stenosis cut-off", verdict_no="Within the Table 15 cut-offs",
      findings=[c("Peak velocity >1.7 m/s", "ptv_vmax", ">", 1.7), c("Mean gradient ≥6 mm Hg", "ptv_meangrad", ">=", 6), c("Pressure half-time ≥230 ms", "ptv_pht", ">=", 230)],
      notes=["Table footnotes: because of respiratory variation, average ≥5 cycles; peak velocity and mean gradient may also be increased with valvular regurgitation. No data yet for EOA or VTI ratio in tricuspid prostheses."], issue=""),

 dict(id="ppm", title="Patient–prosthesis mismatch", topic="prosthetic-ppm", img=0, guideline=ASE24_PROS, src_title="Table 7 · Doppler parameter criteria of aortic valve and mitral valve PPM",
      method="ppm", labels={"normal": "No PPM", "moderate": "Moderate PPM", "severe": "Severe PPM"}, tone={"normal": "normal", "moderate": "moderate", "severe": "severe"},
      rows=[
   r("pav_eoai", "Aortic EOA (indexed)", "cm²/m²", {"B0": [("normal", ">0.85"), ("moderate", "0.85-0.66"), ("severe", "≤0.65")],
                                                      "B1": [("normal", ">0.70"), ("moderate", "0.70-0.56"), ("severe", "≤0.55")]}),
   r("pmv_eoai", "Mitral EOA (indexed)", "cm²/m²", {"B0": [("normal", ">1.2"), ("moderate", "1.2-0.91"), ("severe", "≤0.90")],
                                                      "B1": [("normal", ">1.0"), ("moderate", "1.0-0.76"), ("severe", "≤0.75")]}),
      ],
      notes=["Applies when valve structure and motion are normal and the measured EOA is within 1 SD of the reference EOA."],
      issue="BMI decides which row is used (B0: BMI <30; B1: BMI ≥30); BMI is entered or calculated from height and weight. Indexed EOA is entered or calculated from EOA and BSA."),
]

def build_valves(parse):
    out = []
    for v in VALVES:
        V = {k: x for k, x in v.items() if k != "rows"}
        V["rows"] = []
        for row in v.get("rows", []):
            R = {k: x for k, x in row.items() if k != "cells"}
            sets = row["cells"] if isinstance(row["cells"], dict) else {"*": row["cells"]}
            R["sex"] = isinstance(row["cells"], dict)
            R["bands"], R["printed"] = {}, {}
            for key, cells in sets.items():
                bands = []
                for cell in cells:
                    g, printed = cell[0], cell[1]
                    src = cell[2] if len(cell) > 2 else printed
                    b = parse(src); b["grade"] = g; b["printed"] = printed
                    if src != printed: b["read_as"] = src
                    if "precision" in row: b["round"] = row["precision"]
                    bands.append(b)
                R["bands"][key] = bands
                R["printed"][key] = [b["printed"] for b in bands]
            R["labels"] = v["labels"]
            V["rows"].append(R)
        out.append(V)
    return out
