import os, subprocess, json

root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
assets = {
  'logos': ['public/abkp.png', 'public/uii.png'],
  'demo': ['output-demo/demo-terasusaha.mp4', 'demo-terasusaha.mp4'],
}
report = {}
for k, paths in assets.items():
    report[k] = []
    for p in paths:
        full = os.path.join(root, p)
        exists = os.path.exists(full)
        report[k].append({'path': p, 'exists': exists, 'size': os.path.getsize(full) if exists else 0})
print(json.dumps(report, indent=2))
