"""Pulls public NASA NTRS citation metadata and writes data/corpus.json.gz.

The corpus is not tracked in git. The seed script reads the generated file, so
this runs once before the first seed and whenever the corpus is rebuilt.
"""

import argparse
import gzip
import json
import re
import ssl
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import certifi

api = "https://ntrs.nasa.gov/api/citations/search"
ctx = ssl.create_default_context(cafile=certifi.where())

queries = [
    "fatigue crack growth", "stress concentration factor", "bolted joint fatigue",
    "surface finish fatigue life", "thermal cycling damage", "aluminum alloy fracture",
    "titanium alloy fatigue", "composite delamination", "weld residual stress",
    "creep rupture turbine", "corrosion fatigue aircraft structure", "fastener hole cracking",
    "damage tolerance analysis", "finite element stress analysis", "vibration fatigue testing",
    "bearing failure analysis", "gear tooth bending stress", "pressure vessel burst",
    "fracture toughness measurement", "crack initiation life prediction",
    "residual strength cracked panel", "impact damage composite structure",
    "buckling thin walled structure", "nondestructive evaluation ultrasonic inspection",
    "additive manufacturing mechanical properties", "nickel superalloy microstructure",
    "shot peening residual stress", "fretting fatigue contact", "hydrogen embrittlement",
    "structural health monitoring sensors", "turbine blade thermal barrier coating",
    "adhesive bonded joint strength", "spot weld fatigue", "notch sensitivity metals",
    "environmental effects polymer matrix composite", "low cycle fatigue superalloy",
    "high cycle fatigue blade", "wear friction lubrication", "seal leakage design",
    "cryogenic tank structural design", "landing gear structural loads",
    "rotor dynamics critical speed", "acoustic fatigue panel", "thermal protection system material",
    "elevated temperature mechanical properties", "crack propagation model",
    "aluminum lithium alloy properties", "stress corrosion cracking",
    "fatigue life scatter statistical", "probabilistic structural analysis",
    "structural design loads analysis", "material characterization testing",
    "heat transfer thermal analysis", "combustion chamber cooling",
    "rocket engine turbopump", "bolted flange joint sealing",
    "titanium matrix composite", "metal matrix composite processing",
    "coating oxidation protection", "cryogenic material properties",
    "sandwich structure core", "honeycomb panel testing",
    "aeroelastic response wing", "rotorcraft transmission design",
    "solar array deployment mechanism", "spacecraft structural qualification",
    "strain gauge measurement technique", "load spectrum development",
    "finite element model validation", "durability testing methodology",
    "welding process parameters", "brazing joint properties",
    "polymer aging degradation", "radiation effects materials",
    "friction stir welding aluminum", "casting defects properties",
    "forging microstructure properties", "heat treatment mechanical properties",
    "notch fatigue analysis", "multiaxial fatigue loading",
    "crack closure mechanisms", "fatigue threshold behavior",
    "composite fatigue damage accumulation", "bearing lubrication analysis",
    "seal wear performance", "valve failure analysis",
    "actuator mechanical design", "structural optimization design",
    "reliability analysis structures", "risk assessment structural failure",
    "inspection interval determination", "corrosion protection coatings",
    "fatigue crack detection sensors", "acoustic emission monitoring",
    "thermal barrier coating durability", "ceramic composite high temperature",
    "superalloy creep behavior", "single crystal turbine blade",
    "disk burst containment", "blade containment analysis",
    "impact dynamics analysis", "energy absorption crashworthiness",
    "pressure vessel liner composite", "filament wound structure",
    "adhesive durability environment", "bonded repair patch",
    "fastener installation effects", "hole preparation fatigue",

    "fatigue", "fracture", "composite structures", "structural analysis",
    "mechanical properties", "thermal analysis", "stress analysis",
    "materials testing", "structural testing", "turbine engine",
    "aluminum alloys", "titanium alloys", "ceramic materials",
    "welding", "corrosion", "vibration analysis", "heat transfer",
    "pressure vessels", "bearings", "gears", "seals", "coatings",
    "nondestructive evaluation", "damage tolerance", "creep",
    "design criteria structures", "spacecraft structures", "aircraft structures",
    "propulsion system design", "cryogenic systems",
]

disciplines = [
    ("structural mechanic", "Structural Mechanics"),
    ("structural", "Structural Mechanics"),
    ("metal", "Materials Science"),
    ("composite material", "Materials Science"),
    ("nonmetallic material", "Materials Science"),
    ("material", "Materials Science"),
    ("propulsion", "Propulsion"),
    ("engine", "Propulsion"),
    ("aerodynamic", "Aerodynamics"),
    ("fluid mechanic", "Aerodynamics"),
    ("thermodynamic", "Thermal Engineering"),
    ("heat transfer", "Thermal Engineering"),
    ("mechanical engineering", "Mechanical Design"),
    ("machine", "Mechanical Design"),
    ("instrumentation", "Instrumentation"),
    ("quality assurance", "Reliability and Safety"),
    ("reliability", "Reliability and Safety"),
    ("safety", "Reliability and Safety"),
    ("manufactur", "Manufacturing"),
    ("spacecraft design", "Spacecraft Design"),
    ("aircraft design", "Aircraft Design"),
    ("aircraft", "Aircraft Design"),
    ("spacecraft", "Spacecraft Design"),
]

materials = [
    ("Aluminum Alloy", ["aluminum", "aluminium", "al-li", "aluminum-lithium", "2024", "7075"]),
    ("Titanium Alloy", ["titanium", "ti-6al-4v", "ti6al4v"]),
    ("Nickel Superalloy", ["superalloy", "superalloys", "inconel", "nickel-base", "nickel base", "udimet", "rene"]),
    ("Steel", ["steel", "ferritic", "martensit", "4340"]),
    ("Polymer Matrix Composite", ["carbon fiber", "graphite/epoxy", "graphite epoxy", "polymer matrix",
                                  "epoxy", "laminate", "cfrp", "fiber reinforced"]),
    ("Ceramic Matrix Composite", ["ceramic matrix", "cmc", "sic/sic", "silicon carbide composite"]),
    ("Ceramic", ["ceramic", "silicon carbide", "silicon nitride", "zirconia", "alumina"]),
    ("Polymer", ["polymer", "polyimide", "elastomer", "thermoplastic"]),
    ("Magnesium Alloy", ["magnesium"]),
    ("Copper Alloy", ["copper", "grcop", "bronze"]),
]

components = [
    ("Bolted Joint", ["bolted", "bolt hole", "bolt-hole", "fastener", "rivet", "lug", "pin joint"]),
    ("Weld", ["weld", "friction stir", "brazed"]),
    ("Turbine Blade", ["turbine blade", "blade", "vane", "airfoil", "disk", "rotor blade"]),
    ("Bearing", ["bearing", "raceway", "roller element"]),
    ("Gear", ["gear", "spur", "pinion", "gearbox", "transmission"]),
    ("Shaft", ["shaft", "spindle", "axle"]),
    ("Pressure Vessel", ["pressure vessel", "tank", "cylinder", "vessel", "bottle"]),
    ("Panel", ["panel", "skin", "stiffened", "shell", "plate"]),
    ("Nozzle", ["nozzle", "combustor", "injector", "thrust chamber"]),
    ("Seal", ["seal", "gasket", "o-ring"]),
    ("Pipe", ["pipe", "piping", "tube", "tubing", "duct"]),
    ("Adhesive Joint", ["adhesive", "bondline", "bonded joint"]),
    ("Spar", ["spar", "spars", "rib", "ribs", "stringer", "stringers", "longeron", "airframe"]),
    ("Landing Gear", ["landing gear", "strut", "struts", "actuator"]),
]

failures = [
    ("Fatigue Cracking", ["fatigue crack", "crack initiation", "crack growth", "crack propagation",
                          "cyclic load", "fatigue life", "s-n curve", "fatigue"]),
    ("Fracture", ["fracture toughness", "fracture", "brittle failure", "residual strength", "rupture"]),
    ("Stress Corrosion Cracking", ["stress corrosion", "scc", "corrosion fatigue"]),
    ("Corrosion", ["corrosion", "pitting", "oxidation", "galvanic"]),
    ("Creep", ["creep", "stress rupture", "time-dependent deformation"]),
    ("Delamination", ["delamination", "disbond", "debond", "interlaminar"]),
    ("Buckling", ["buckling", "collapse", "instability", "crippling"]),
    ("Wear", ["wear", "fretting", "galling", "abrasion", "erosion"]),
    ("Thermal Fatigue", ["thermal fatigue", "thermal cycling", "thermomechanical fatigue", "thermal shock"]),
    ("Impact Damage", ["impact damage", "impact", "foreign object", "ballistic"]),
    ("Vibration", ["vibration", "resonance", "flutter", "acoustic fatigue", "dynamic response"]),
    ("Yielding", ["yield", "plastic deformation", "overload", "permanent set"]),
    ("Embrittlement", ["embrittlement", "hydrogen"]),
]

def fetch(q, offset=0, size=100):
    url = api + "?" + urllib.parse.urlencode({"q": q, "page.size": size, "page.from": offset})
    req = urllib.request.Request(url, headers={"Accept": "application/json",
                                               "User-Agent": "edks-corpus-builder"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=90, context=ctx) as r:
                return json.load(r).get("results", [])
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2 * (attempt + 1))
    return []

def prep(table):
    return [(label, re.compile("|".join(r"\b" + re.escape(w) + r"\b" for w in words)))
            for label, words in table]

def pick(table, text):
    """Highest hit count wins, ties go to whichever entry is listed first."""
    best, score = None, 0
    for label, pat in table:
        n = len(pat.findall(text))
        if n > score:
            best, score = label, n
    return best

def discipline(cats):
    for c in cats:
        low = c.lower()
        for key, label in disciplines:
            if key in low:
                return label
    return "General Engineering"

def clean(s):
    return re.sub(r"\s+", " ", s or "").strip()

def yearof(nid):
    head = str(nid)[:4]
    if not head.isdigit():
        return None
    y = int(head)
    return y if 1960 <= y <= 2026 else None

def center(c):
    name = (c or {}).get("name") or ""
    if "Center" in name or "Laboratory" in name or name == "Headquarters":
        return f"NASA {name}" if not name.startswith("NASA") else name
    return "NASA Technical Reports Server"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--target", type=int, default=26000, help="stop once this many raw records are held")
    ap.add_argument("--pages", type=int, default=8, help="max result pages per query (100 each)")
    ap.add_argument("--refresh", action="store_true", help="ignore the cached raw download")
    args = ap.parse_args()

    root = Path(__file__).resolve().parents[1]
    cache = root / "data" / "ntrs-raw.json"

    raw, done = {}, {}
    if cache.exists() and not args.refresh:
        blob = json.loads(cache.read_text())
        raw, done = blob["records"], blob["done"]
        print(f"resuming from {len(raw)} cached records")

    if len(raw) < args.target:

        for i, q in enumerate(queries):
            start = done.get(q, 0)
            if start >= args.pages:
                continue
            got = 0
            for page in range(start, args.pages):
                try:
                    hits = fetch(q, offset=page * 100)
                except Exception as e:
                    print(f"  skip {q!r} page {page}: {e}", file=sys.stderr)
                    break
                done[q] = page + 1
                if not hits:
                    break
                for h in hits:

                    raw[str(h["id"])] = h
                got += len(hits)
                time.sleep(0.2)
                if len(hits) < 100:
                    done[q] = args.pages
                    break
            print(f"[{i+1}/{len(queries)}] {q} +{got} hits, {len(raw)} unique")
            if len(raw) >= args.target:
                print(f"reached {args.target} raw records, stopping early")
                break
        cache.write_text(json.dumps({"records": raw, "done": done}))

    mats, comps, fails = prep(materials), prep(components), prep(failures)
    docs = []
    seen = set()
    for h in raw.values():
        key = str(h["id"])
        if key in seen:
            continue
        seen.add(key)
        title = clean(h.get("title"))
        abstract = clean(h.get("abstract"))
        if len(abstract) < 250 or len(title) < 10:
            continue
        kw = [clean(k) for k in (h.get("keywords") or [])]
        text = " ".join([title, abstract, " ".join(kw)]).lower()

        year = yearof(h["id"])
        if not year:
            continue
        docs.append({
            "external_id": str(h["id"]),
            "title": title,
            "abstract": abstract,
            "source": center(h.get("center")),
            "source_url": f"https://ntrs.nasa.gov/citations/{h['id']}",
            "publication_year": year,
            "discipline": discipline(h.get("subjectCategories") or []),
            "material": pick(mats, text),
            "component": pick(comps, text),
            "failure_mode": pick(fails, text),
            "keywords": kw[:12],
        })

    docs.sort(key=lambda d: d["external_id"])

    out = root / "data" / "corpus.json.gz"
    with gzip.open(out, "wt", encoding="utf-8") as f:
        json.dump(docs, f, ensure_ascii=False)
    print(f"\nwrote {len(docs)} documents to {out}")

    for name, key in [("discipline", "discipline"), ("material", "material"),
                      ("component", "component"), ("failure mode", "failure_mode")]:
        counts = {}
        for d in docs:
            counts[d[key]] = counts.get(d[key], 0) + 1
        top = sorted(counts.items(), key=lambda kv: -kv[1])
        print(f"{name}: " + ", ".join(f"{k}={v}" for k, v in top[:8]))

if __name__ == "__main__":
    main()
