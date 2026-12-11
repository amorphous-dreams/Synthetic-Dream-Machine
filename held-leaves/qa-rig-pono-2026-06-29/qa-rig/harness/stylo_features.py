# stylo_features — sidecar bridge. RUN BY THE SIDECAR VENV (.venv-stylo), NOT the main venv.
# Reads a text file (arg) -> runs StyloMetrix(en) -> emits the feature record as one JSON line on stdout.
# blend_pipeline (main venv) calls this via subprocess: .venv-stylo/python stylo_features.py <textfile>
# Keeps the numpy<2 / spaCy-3.7 StyloMetrix stack fully isolated from the main numpy-2.3 spine.
import sys, json
def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "usage: stylo_features.py <textfile>"})); return
    text = open(sys.argv[1], encoding="utf-8", errors="replace").read()
    from stylo_metrix import StyloMetrix
    sm = StyloMetrix("en")
    out = sm.transform([text])           # StyloMetrix API -> a dataframe (polars or pandas)
    try:
        rec = out.to_dicts()[0]          # polars
    except AttributeError:
        rec = out.iloc[0].to_dict()      # pandas fallback
    # drop any non-feature text columns; keep numeric features
    rec = {k: v for k, v in rec.items() if k.lower() not in ("text", "id")}
    print(json.dumps(rec, ensure_ascii=False, default=str))
if __name__ == "__main__":
    main()
