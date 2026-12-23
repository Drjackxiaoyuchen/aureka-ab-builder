"""Rebuild the bundled nonzero counts from the original, unedited Pryor S2 XLSX."""
from hashlib import sha256
import json
from pathlib import Path
import sys
from openpyxl import load_workbook

source = Path(sys.argv[1])
checksum = sha256(source.read_bytes()).hexdigest()
assert checksum == "7c444e99e5e4d245461a892e8543a35c84987f93abcee7098de9d9d817237e94"
sheet = load_workbook(source, read_only=True).active
header, *rows = list(sheet.values)
assert sheet.title == "Table S2. BsmBI-v2"
assert set(header[1:]) == {r[0] for r in rows} and len(rows) == 256
counts = {r[0]: {k: n for k, n in zip(header[1:], r[1:]) if n} for r in rows}
assert sum(sum(r.values()) for r in counts.values()) == 219378
assert all(counts[b][a] == n for a in counts for b, n in counts[a].items())
result = dict(source="Pryor et al. 2020. PLOS ONE Table S2, BsmBI-v2. CC BY 4.0",
              doi="10.1371/journal.pone.0238592.s002", sha256=checksum, counts=counts)
Path("data/pryor-s2.json").write_text(json.dumps(result, sort_keys=True, separators=(',', ':')) + '\n')
