"""Catalog of every measurement the calculator understands.
Builds calc/inputs.json (used by both pages).
Every typed reference row from reference.json is an input too, so a value can be graded directly.
Usage (repo root): python3 -I calc/inputs.py
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = json.load(open(os.path.join(ROOT, "calc", "reference.json")))

# canonical unit -> accepted units (normalised: lowercase, no spaces, ² -> 2) and factor to canonical
UNITS = {
    "cm": {"cm": 1, "mm": 0.1, "m": 100},
    "cm/m²": {"cm/m2": 1, "mm/m2": 0.1},
    "mL": {"ml": 1, "cc": 1},
    "mL/m²": {"ml/m2": 1},
    "g": {"g": 1, "gm": 1, "grams": 1},
    "g/m²": {"g/m2": 1, "gm/m2": 1},
    "%": {"%": 1, "percent": 1},
    "m/s": {"m/s": 1, "cm/s": 0.01},
    "cm/s": {"cm/s": 1, "m/s": 100},
    "ms": {"ms": 1, "msec": 1, "s": 1000},
    "mmHg": {"mmhg": 1},
    "cm²": {"cm2": 1, "mm2": 0.01},
    "cm²/m²": {"cm2/m2": 1},
    "kg": {"kg": 1, "lb": 0.45359237, "lbs": 0.45359237},
    "height": {"cm": 1, "m": 100, "in": 2.54, "inches": 2.54},
    "m²": {"m2": 1},
    "y": {"y": 1, "yr": 1, "years": 1, "yo": 1},
    "bpm": {"bpm": 1, "/min": 1},
    "": {"": 1},
    "kg/m²": {"kg/m2": 1},
}

def unit_key(u): return "height" if u == "height" else u

# id, label, canonical unit, group, plausible [min,max] in canonical units, aliases/notes for the model[, options]
OPT_YN = [[0, "No"], [1, "Yes"]]
EXTRA = [
 ("age", "Age", "y", "body", [1, 110], "years"),
 ("height", "Height", "height", "body", [100, 230], "cm, m or inches; for feet+inches give total inches"),
 ("weight", "Weight", "kg", "body", [25, 300], "kg or lb"),
 ("bsa", "BSA", "m²", "body", [0.8, 3.2], "body surface area"),
 ("hr", "Heart rate", "bpm", "body", [20, 250], "HR"),
 ("lav", "LA volume (biplane)", "mL", "la", [10, 400], "LA volume not indexed, LAV"),
 ("rav", "RA volume", "mL", "ra", [5, 400], "RA volume not indexed, RAV"),
 ("ivc", "IVC diameter", "cm", "ivc", [0.5, 4.5], "IVC size"),
 ("ivc_collapse", "IVC collapse with sniff", "%", "ivc", [0, 100], "collapsibility; '>50%' -> 60, '<50%' -> 30 only if no number is given"),
 ("ao_sinus", "Aortic root (sinuses of Valsalva)", "cm", "aorta", [1.5, 8], "aortic root, sinus, SoV"),
 ("ao_asc", "Ascending aorta", "cm", "aorta", [1.5, 9], "tubular/proximal ascending aorta"),
 ("lvot_d", "LVOT diameter", "cm", "flow", [1.2, 3.5], "LVOT d"),
 ("lvot_vti", "LVOT VTI", "cm", "flow", [5, 50], "LVOT VTI"),
 ("lvot_vmax", "LVOT peak velocity", "m/s", "av", [0.3, 3], "LVOT Vmax/V1"),
 ("av_vmax", "Aortic valve peak velocity", "m/s", "av", [0.5, 7], "AV Vmax, AV peak velocity, V2"),
 ("av_vti", "Aortic valve VTI", "cm", "av", [10, 200], "AV VTI"),
 ("av_meangrad", "Aortic valve mean gradient", "mmHg", "av", [1, 150], "AV MG"),
 ("mv_pht", "Mitral pressure half-time", "ms", "ms", [20, 600], "PHT"),
 ("mv_e", "Mitral E velocity", "cm/s", "dia", [20, 250], "E wave"),
 ("mv_a", "Mitral A velocity", "cm/s", "dia", [10, 200], "A wave"),
 ("e_sept", "Septal e′", "cm/s", "dia", [1, 25], "septal e prime"),
 ("e_lat", "Lateral e′", "cm/s", "dia", [1, 30], "lateral e prime"),
 ("pisa_r", "PISA radius (MR)", "cm", "mr", [0.1, 2], "PISA radius for mitral regurgitation"),
 ("alias_v", "Aliasing velocity (PISA)", "cm/s", "mr", [10, 80], "Nyquist/aliasing velocity"),
 ("mr_vmax", "MR peak velocity", "m/s", "mr", [2, 8], "MR Vmax"),
 ("mr_vti", "MR VTI", "cm", "mr", [50, 300], "MR jet VTI"),
 ("e_avg", "Average e′", "cm/s", "dia", [1, 25], "only if given directly as average/mean e′"),
 ("ee_sept", "E/e′ septal", "", "dia", [1, 60], "only if the ratio itself is given"),
 ("ee_lat", "E/e′ lateral", "", "dia", [1, 60], "only if the ratio itself is given"),
 ("ee_avg", "E/e′ average", "", "dia", [1, 60], "only if the ratio itself is given; plain 'E/e′' with no site means average"),
 ("mv_ea", "Mitral E/A ratio", "", "dia", [0.2, 6], "only if the ratio itself is given"),
 ("lars", "LA reservoir strain (LARS)", "%", "dia", [1, 70], "LA strain, LASr; give as a positive number"),
 ("rhythm_af", "Atrial fibrillation during the study", "", "dia", None, "1 if the study was done in atrial fibrillation, 0 if sinus rhythm is stated", OPT_YN),
 # ASE 2025 diastolic, Figure 3 legend (Atul, Dec 10): conditions where the sinus-rhythm algorithm is not applied. Yes only when stated, never inferred from a number.
 ("dd_x_ms", "Mitral stenosis (any degree)", "", "dia", None, "1 if mitral stenosis of any degree is stated, 0 if stated absent", OPT_YN),
 ("dd_x_mr", "Severe primary mitral regurgitation", "", "dia", None, "1 only if severe primary (degenerative) MR is stated", OPT_YN),
 ("dd_x_mac", "Moderate or severe mitral annular calcification", "", "dia", None, "1 if moderate or severe MAC is stated (not mild)", OPT_YN),
 ("dd_x_mvi", "Mitral valve repair, replacement or TEER", "", "dia", None, "1 if a mitral repair, annuloplasty, mitral prosthesis or mitral TEER (MitraClip) is stated", OPT_YN),
 ("dd_x_htx", "Heart transplant", "", "dia", None, "1 if the patient is a heart transplant recipient", OPT_YN),
 ("dd_x_ph", "Noncardiac pulmonary hypertension", "", "dia", None, "1 if pulmonary hypertension of a noncardiac (precapillary) cause is stated", OPT_YN),
 ("dd_x_cp", "Pericardial constriction", "", "dia", None, "1 if pericardial constriction is stated", OPT_YN),
 ("dd_x_lvad", "LV assist device", "", "dia", None, "1 if an LV assist device is present", OPT_YN),
 ("pv_sd", "Pulmonary vein S/D ratio", "", "dia", [0.1, 5], "PV S/D"),
 # Atul (Nov 23): values the report prints are used as printed, so these can be read rather than recalculated
 ("rwt", "Relative wall thickness", "", "lv", [0.1, 1.5], "RWT; only if the value itself is given"),
 ("fs", "Fractional shortening", "%", "lv", [3, 70], "FS; only if the value itself is given"),
 ("av_pg", "Aortic valve peak gradient", "mmHg", "av", [1, 250], "AV peak gradient, AV PG max; only if given"),
 ("tr_pg", "TR peak gradient", "mmHg", "rv_function", [1, 150], "TR PG, TV PG, TR peak gradient; only if given"),
 ("sv", "Stroke volume", "mL", "flow", [5, 250], "SV, stroke volume (LVOT or unspecified); not Simpson's single-plane SV"),
 ("svi", "Stroke volume index", "mL/m²", "flow", [3, 150], "SVi, stroke index (LVOT or unspecified)"),
 ("ivrt", "IVRT", "ms", "dia", [20, 200], "isovolumic relaxation time"),
 ("bmi", "BMI", "kg/m²", "body", [10, 80], "only if BMI is stated"),
 # ---- native aortic valve ----
 ("ava", "Aortic valve area", "cm²", "v_as", [0.2, 6], "AVA stated directly (any method); not prosthetic"),
 ("avai", "Indexed AVA", "cm²/m²", "v_as", [0.1, 3], "AVA index stated directly"),
 ("av_vr", "AV velocity ratio / DVI", "", "v_as", [0.05, 1.2], "native AV velocity ratio or DVI stated directly"),
 # ---- AR ----
 ("ar_vcw", "AR vena contracta width", "cm", "v_ar", [0.05, 2], "AR VC"),
 ("ar_jet_lvot", "AR jet width/LVOT width", "%", "v_ar", [1, 100], ""),
 ("ar_jet_csa", "AR jet CSA/LVOT CSA", "%", "v_ar", [1, 100], ""),
 ("ar_pht", "AR pressure half-time", "ms", "v_ar", [50, 1500], "AR PHT"),
 ("ar_rvol", "AR regurgitant volume", "mL", "v_ar", [1, 300], ""),
 ("ar_rf", "AR regurgitant fraction", "%", "v_ar", [1, 90], ""),
 ("ar_eroa", "AR EROA", "cm²", "v_ar", [0.01, 1.5], ""),
 ("ar_flail", "AR: flail aortic valve", "", "v_ar", None, "1 if a flail aortic leaflet is stated, 0 if stated absent", OPT_YN),
 ("peri_eff", "Pericardial effusion (as described)", "", "peri", None, "size exactly as described in the report, never inferred from a measurement: 1 none, 2 trivial, 3 small, 4 moderate, 5 large (\"small to moderate\" → 4 only if it says moderate; use the larger size stated)", [[1,"None"],[2,"Trivial"],[3,"Small"],[4,"Moderate"],[5,"Large"]]),
 ("ar_conv", "AR flow convergence", "", "v_ar", None, "1 none or very small, 2 intermediate, 3 large", [[1,"None or very small"],[2,"Intermediate"],[3,"Large"]]),
 ("ar_cw", "AR CW jet density", "", "v_ar", None, "1 soft/incomplete/faint, 2 dense", [[1,"Soft, incomplete or faint"],[2,"Dense"]]),
 ("ar_reversal", "Descending aorta diastolic flow reversal", "", "v_ar", None, "1 brief early diastolic, 2 intermediate, 3 prominent holodiastolic", [[1,"Brief, early diastolic"],[2,"Intermediate"],[3,"Prominent holodiastolic"]]),
 # ---- MR ----
 ("mr_vcw", "MR vena contracta width", "cm", "v_mr", [0.05, 2], "MR VC"),
 ("mr_eroa", "MR EROA", "cm²", "v_mr", [0.01, 2], "stated directly"),
 ("mr_rvol", "MR regurgitant volume", "mL", "v_mr", [1, 300], "stated directly"),
 ("mr_rf", "MR regurgitant fraction", "%", "v_mr", [1, 90], ""),
 ("mr_flail", "MR: flail leaflet / ruptured papillary muscle", "", "v_mr", None, "1 if stated present, 0 if stated absent", OPT_YN),
 ("mr_jet", "MR colour jet", "", "v_mr", None, "1 small narrow central, 2 intermediate/variable, 3 large central >50% of LA, 4 eccentric wall-impinging", [[1,"Small, narrow, central"],[2,"Intermediate / variable"],[3,"Large central (>50% of LA)"],[4,"Eccentric, wall-impinging"]]),
 ("mr_cw", "MR CW jet", "", "v_mr", None, "1 soft/faint/partial, 2 dense but partial or parabolic, 3 holosystolic dense triangular", [[1,"Soft, faint or partial"],[2,"Dense, partial or parabolic"],[3,"Holosystolic, dense, triangular"]]),
 ("mr_pv", "Pulmonary vein flow", "", "v_mr", None, "1 systolic dominance, 2 systolic blunting, 3 systolic flow reversal", [[1,"Systolic dominance"],[2,"Systolic blunting"],[3,"Systolic flow reversal"]]),
 ("mr_elliptical", "MR: elliptical regurgitant orifice", "", "v_mr", None, "1 if stated", OPT_YN),
 # ---- TR ----
 ("tr_vcw", "TR vena contracta width", "cm", "v_tr", [0.05, 3], "TR VC"),
 ("tr_pisa_r", "TR PISA radius", "cm", "v_tr", [0.1, 2.5], ""),
 ("tr_alias_v", "TR aliasing velocity (PISA)", "cm/s", "v_tr", [10, 80], "Nyquist/aliasing velocity stated with the TR PISA"),
 ("tr_eroa", "TR EROA", "cm²", "v_tr", [0.01, 3], ""),
 ("tr_rvol", "TR regurgitant volume", "mL", "v_tr", [1, 300], ""),
 ("tr_jet_area", "TR colour jet area", "cm²", "v_tr", [0.5, 60], ""),
 ("tv_e", "Tricuspid inflow E velocity", "m/s", "v_tr", [0.2, 3], "tricuspid E wave"),
 ("tr_flail", "TR: dilated annulus without coaptation, or flail leaflet", "", "v_tr", None, "1 if stated present, 0 if stated absent", OPT_YN),
 ("tr_jet", "TR colour jet", "", "v_tr", None, "1 thin small central, 2 moderate central, 3 large central >50% of RA, 4 eccentric wall-impinging", [[1,"Thin, small, central"],[2,"Moderate central"],[3,"Large central (>50% of RA)"],[4,"Eccentric, wall-impinging"]]),
 ("tr_cw", "TR CW jet", "", "v_tr", None, "1 faint/partial/incomplete, 2 dense parabolic, 3 dense triangular or sine wave", [[1,"Faint, partial or incomplete"],[2,"Dense, parabolic"],[3,"Dense, triangular or sine wave"]]),
 ("tr_hv", "Hepatic vein flow", "", "v_tr", None, "1 systolic dominance, 2 systolic blunting, 3 systolic flow reversal", [[1,"Systolic dominance"],[2,"Systolic blunting"],[3,"Systolic flow reversal"]]),
 ("tr_inflow", "Tricuspid inflow pattern", "", "v_tr", None, "1 A-wave dominant, 2 variable, 3 E-wave dominant", [[1,"A-wave dominant"],[2,"Variable"],[3,"E-wave dominant"]]),
 # ---- PR ----
 ("pr_jet_annulus", "PR jet width/annulus", "%", "v_pr", [1, 100], ""),
 ("pr_pht", "PR pressure half-time", "ms", "v_pr", [20, 1000], ""),
 ("pr_rf", "PR regurgitant fraction", "%", "v_pr", [1, 90], ""),
 ("pr_jet", "PR colour jet", "", "v_pr", None, "1 small with narrow width, 2 intermediate, 3 wide", [[1,"Small, narrow"],[2,"Intermediate"],[3,"Wide"]]),
 ("pr_cw", "PR CW jet", "", "v_pr", None, "1 soft or faint, 2 dense", [[1,"Soft or faint"],[2,"Dense"]]),
 ("pr_decel", "PR deceleration", "", "v_pr", None, "1 slow deceleration, 2 steep deceleration", [[1,"Slow"],[2,"Steep"]]),
 ("pr_early_term", "PR: early termination of flow", "", "v_pr", None, "1 if stated", OPT_YN),
 ("pr_pa_reversal", "Diastolic flow reversal in PA branches", "", "v_pr", None, "1 if stated", OPT_YN),
 # ---- MS / TS ----
 ("mva", "Mitral valve area", "cm²", "v_ms", [0.2, 6], "MVA by planimetry or stated directly; not prosthetic"),
 ("ms_meangrad", "Mitral mean gradient (native)", "mmHg", "v_ms", [0.5, 40], "MV MG, native valve"),
 ("ts_meangrad", "Tricuspid mean gradient (native)", "mmHg", "v_ts", [0.5, 30], ""),
 ("ts_vti", "Tricuspid inflow VTI (native)", "cm", "v_ts", [5, 200], ""),
 ("ts_pht", "Tricuspid pressure half-time (native)", "ms", "v_ts", [20, 600], ""),
 ("ts_area", "Tricuspid valve area (native)", "cm²", "v_ts", [0.2, 10], ""),
 # ---- prosthetic aortic ----
 ("pav_vmax", "Prosthetic AV peak velocity", "m/s", "v_pav", [0.5, 7], "only for a prosthetic/replaced aortic valve (AVR, SAVR, TAVI/TAVR)"),
 ("pav_meangrad", "Prosthetic AV mean gradient", "mmHg", "v_pav", [1, 120], "prosthetic aortic valve"),
 ("pav_vti", "Prosthetic AV VTI", "cm", "v_pav", [5, 200], "prosthetic aortic valve"),
 ("pav_dvi", "Prosthetic AV DVI", "", "v_pav", [0.05, 1.2], "stated directly"),
 ("pav_at", "Prosthetic AV acceleration time", "ms", "v_pav", [20, 250], "AT"),
 ("pav_at_et", "Prosthetic AV AT/ET ratio", "", "v_pav", [0.05, 0.8], ""),
 ("pav_eoa", "Prosthetic AV EOA", "cm²", "v_pav", [0.3, 5], ""),
 ("pav_eoai", "Prosthetic AV indexed EOA", "cm²/m²", "v_pav", [0.2, 3], ""),
 ("pav_contour", "Prosthetic AV jet contour", "", "v_pav", None, "1 triangular early peaking, 2 intermediate, 3 rounded symmetric (late peaking)", [[1,"Triangular, early peaking"],[2,"Intermediate"],[3,"Rounded, symmetric"]]),
 # ---- prosthetic AR ----
 ("par_vcw", "Prosthetic AR vena contracta width", "cm", "v_par", [0.05, 2], ""),
 ("par_vca", "Prosthetic AR vena contracta area", "cm²", "v_par", [0.01, 2], ""),
 ("par_jet_lvot", "Prosthetic AR jet width/LVOT", "%", "v_par", [1, 100], ""),
 ("par_circ", "Prosthetic AR circumferential extent", "%", "v_par", [1, 100], "paravalvular circumferential extent"),
 ("par_pht", "Prosthetic AR pressure half-time", "ms", "v_par", [50, 1500], ""),
 ("par_rvol", "Prosthetic AR regurgitant volume", "mL", "v_par", [1, 300], ""),
 ("par_rf", "Prosthetic AR regurgitant fraction", "%", "v_par", [1, 90], ""),
 ("par_eroa", "Prosthetic AR EROA", "cm²", "v_par", [0.01, 1.5], ""),
 ("par_conv", "Prosthetic AR flow convergence", "", "v_par", None, "1 small or none, 2 intermediate, 3 large", [[1,"Small or none"],[2,"Intermediate"],[3,"Large"]]),
 ("par_reversal", "Descending aorta flow reversal (prosthetic AR)", "", "v_par", None, "1 none or brief, 2 intermediate, 3 prominent holodiastolic", [[1,"None or brief"],[2,"Intermediate"],[3,"Prominent holodiastolic"]]),
 # ---- prosthetic mitral ----
 ("pmv_vmax", "Prosthetic MV peak velocity", "m/s", "v_pmv", [0.5, 4], "prosthetic/replaced mitral valve"),
 ("pmv_meangrad", "Prosthetic MV mean gradient", "mmHg", "v_pmv", [0.5, 40], ""),
 ("pmv_vti", "Prosthetic MV VTI", "cm", "v_pmv", [5, 120], ""),
 ("pmv_vti_ratio", "VTI PrMV/VTI LVOT", "", "v_pmv", [0.5, 6], "stated directly"),
 ("pmv_eoa", "Prosthetic MV EOA", "cm²", "v_pmv", [0.3, 6], ""),
 ("pmv_eoai", "Prosthetic MV indexed EOA", "cm²/m²", "v_pmv", [0.2, 4], ""),
 ("pmv_pht", "Prosthetic MV pressure half-time", "ms", "v_pmv", [20, 600], ""),
 ("pmr_vcw", "Prosthetic MR vena contracta width", "cm", "v_pmr", [0.05, 2], ""),
 ("pmr_vca", "Prosthetic MR vena contracta area", "cm²", "v_pmr", [0.01, 2], ""),
 ("pmr_pisa_r", "Prosthetic MR PISA radius", "cm", "v_pmr", [0.1, 2], ""),
 ("pmr_alias_v", "Prosthetic MR aliasing velocity (PISA)", "cm/s", "v_pmr", [10, 80], "Nyquist/aliasing velocity stated with the prosthetic MR PISA"),
 ("pmr_rvol", "Prosthetic MR regurgitant volume", "mL", "v_pmr", [1, 300], ""),
 ("pmr_rf", "Prosthetic MR regurgitant fraction", "%", "v_pmr", [1, 90], ""),
 ("pmr_eroa", "Prosthetic MR EROA", "cm²", "v_pmr", [0.01, 2], ""),
 ("pmr_dehiscence", "Prosthetic MR: dehiscence, incomplete occluder closure or flail", "", "v_pmr", None, "1 if stated", OPT_YN),
 ("pmr_multi", "Prosthetic MR: ≥2 moderate jets", "", "v_pmr", None, "1 if stated", OPT_YN),
 ("pmr_jet", "Prosthetic MR colour jet", "", "v_pmr", None, "1 small narrow central, 2 intermediate, 3 large central >50% of LA", [[1,"Small, narrow, central"],[2,"Intermediate"],[3,"Large central (>50% of LA)"]]),
 ("pmr_cw", "Prosthetic MR CW jet", "", "v_pmr", None, "1 soft or incomplete, 2 dense", [[1,"Soft or incomplete"],[2,"Dense"]]),
 ("pmr_pv", "Pulmonary vein flow (prosthetic MR)", "", "v_pmr", None, "1 systolic dominance, 2 blunting, 3 systolic reversal", [[1,"Systolic dominance"],[2,"Systolic blunting"],[3,"Systolic flow reversal"]]),
 # ---- prosthetic tricuspid ----
 ("ptv_vmax", "Prosthetic TV peak velocity", "m/s", "v_ptv", [0.3, 4], "prosthetic tricuspid valve"),
 ("ptv_meangrad", "Prosthetic TV mean gradient", "mmHg", "v_ptv", [0.5, 30], ""),
 ("ptv_pht", "Prosthetic TV pressure half-time", "ms", "v_ptv", [20, 800], ""),
 ("pv_annulus_d", "RVOT/pulmonic annulus diameter (for Qp)", "cm", "flow", [1, 4], "only when used for Qp/Qs"),
 ("rvot_vti", "RVOT VTI", "cm", "flow", [5, 40], "RVOT VTI"),
]

# plausible ranges for reference-row inputs (canonical units) - used to catch mm/cm and cm/s vs m/s slips
PLAUS = {
 "cm": [0.1, 12], "cm/m²": [0.05, 8], "mL": [3, 600], "mL/m²": [2, 300], "g": [20, 800], "g/m²": [15, 400],
 "%": [1, 95], "m/s": [0.1, 8], "cm/s": [0.5, 40], "ms": [10, 600], "mmHg": [0, 150], "cm²": [2, 80], "cm²/m²": [1, 40], "": [0, 20],
}
# tighter ranges for common measurements (canonical units)
PLAUS_ID = {
 "lvidd": [2, 10], "lvids": [1, 9], "ivsd": [0.3, 3.5], "lvpwd": [0.3, 3.5], "lvidd_i": [1, 6], "lvids_i": [0.5, 5],
 "lvedv": [20, 500], "lvesv": [5, 450], "lvedv_i": [10, 250], "lvesv_i": [3, 220], "lvef": [5, 90],
 "lvmass_lin": [40, 700], "lvmass_2d": [40, 700], "lvmass_lin_i": [20, 350], "lvmass_2d_i": [20, 350], "lavi": [5, 200],
 "rv_basal": [1.5, 8], "rv_mid": [1.2, 7], "rv_long": [4, 12], "rvot_plax": [1.2, 6], "rvot_prox": [1.2, 6], "rvot_distal": [1, 5],
 "rvwt": [0.1, 2], "pa": [1, 6], "tapse": [0.3, 4], "rv_s": [2, 25], "rv_fac": [5, 80], "rv_3d_ef": [5, 85],
 "trv": [0.5, 6.5], "rvsp": [10, 150], "rap": [0, 30], "rv_dt": [40, 500], "rvot_acct": [30, 250],
 "ra_major": [2, 10], "ra_minor": [1.5, 9], "ra_area": [5, 60], "ravi_disks": [5, 150], "ravi_al": [5, 150],
}
GROUP_OF = {"lv": "lv", "la": "la", "rv_size": "rv_size", "rv_function": "rv_function", "ra": "ra"}
NOTES = {
 "lvmass_lin": "LV mass by linear/M-mode/cube formula (default when the method isn't stated)",
 "lvmass_lin_i": "LV mass index, linear method (default when the method isn't stated)",
 "lvmass_2d": "only when 2D/area-length/truncated ellipsoid is stated",
 "lvmass_2d_i": "only when 2D/area-length/truncated ellipsoid is stated",
 "ravi_disks": "RA volume index (default when the method isn't stated)",
 "ravi_al": "only when area-length is stated",
 "lvedv": "LVEDV, EDV, LVEDV (Simp., Biplane), MOD biplane EDV; biplane if both biplane and single-plane are given", "lvesv": "LVESV, ESV, LVESV biplane (Simp.); biplane if both are given", "lvidd": "LVIDd, LVEDD", "lvids": "LVIDs, LVESD",
 "ivsd": "IVSd, septum", "lvpwd": "LVPWd, posterior wall", "lavi": "LAVI", "tapse": "TAPSE", "rv_s": "RV S′, S prime",
 "trv": "TR Vmax, TR velocity", "rap": "RAP, RA pressure (only if stated as a number)", "rvsp": "RVSP, PASP, PA systolic pressure",
 "rv_fac": "FAC", "rv_basal": "RVD1, RV basal, RV base, RVIDD / RV end-diastolic diameter (basal unless another level or M-mode is stated)", "rv_mid": "RVD2", "rv_long": "RVD3",
}

def norm(u): return u.lower().replace(" ", "").replace("²", "2").replace("μ", "u")

def build():
    inputs = []
    for (id, label, unit, group, plaus, alias, *opt) in EXTRA:
        d = dict(id=id, label=label, unit="cm" if unit == "height" else unit, units=UNITS[unit_key(unit)], group=group, plaus=plaus, alias=alias)
        if opt: d["options"] = opt[0]; d["units"] = {"": 1}
        inputs.append(d)
    for t in REF["tables"]:
        for r in t["rows"]:
            if "id" not in r: continue
            u = r["unit"]
            if u not in UNITS: raise SystemExit(f"no unit table for {u!r} ({r['id']})")
            inputs.append(dict(id=r["id"], label=r["label"], unit=u, units=UNITS[u], group=GROUP_OF[t["id"]],
                               plaus=PLAUS_ID.get(r["id"], PLAUS.get(u)), alias=NOTES.get(r["id"], ""), ref=True))
    ids = [i["id"] for i in inputs]
    dup = {x for x in ids if ids.count(x) > 1}
    if dup: raise SystemExit(f"duplicate ids {dup}")
    return inputs

if __name__ == "__main__":
    inputs = build()
    json.dump(inputs, open(os.path.join(ROOT, "calc", "inputs.json"), "w"), ensure_ascii=False, indent=1)
    print(len(inputs), "inputs")
