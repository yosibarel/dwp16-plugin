"""Prepare a DWP-16 agent content release from an edited copy of the previous folder."""
import argparse
import hashlib
import json
import re
from pathlib import Path

feed = Path(__file__).resolve().parents[2] / "ai/dwp16/v1"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("revision", type=int)
parser.add_argument("version", help="Display version, for example 1.0.2")
args = parser.parse_args()
manifest_path = feed / "manifest.json"
previous = json.loads(manifest_path.read_text(encoding="utf-8"))
if args.revision <= previous["revision"] or not re.fullmatch(r"\d+\.\d+\.\d+", args.version):
    parser.error("Use a higher revision and a numeric major.minor.patch version.")
folder = feed / str(args.revision)
files = {}
for name in ("Prompt.md", "DWP16-Guide.md", "Signal-Flow.md", "Agent-Control-Coverage.md"):
    data = (folder / name).read_bytes()
    data.decode("utf-8")
    if not 0 < len(data) <= 512 * 1024 or b"\0" in data:
        parser.error(f"Invalid content in {name}")
    files[name] = hashlib.sha256(data).hexdigest()
manifest_path.write_text(json.dumps(dict(schema=1, revision=args.revision, version=args.version, files=files),
                                    indent=2) + "\n", encoding="utf-8")
