import sys, os, random, re
import pandas as pd
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
rng = random.Random(475)

def rd(name):
    return pd.read_csv(os.path.join(SRC, f"f1db-{name}.csv"), low_memory=False)

def ms_to_lap(ms):
    if pd.isna(ms): return None
    ms = int(round(ms)); m, rem = divmod(ms, 60000)
    return f"{m}:{rem // 1000:02d}.{rem % 1000:03d}"

countries = rd("countries").set_index("id")
races = rd("races")
results = rd("races-race-results")
grid = rd("races-starting-grid-positions")
flaps = rd("races-fastest-laps")
gps = rd("grands-prix").set_index("id")
circ = rd("circuits")
cons = rd("constructors").set_index("id")
drv = rd("drivers").set_index("id")
chassis = rd("chassis").set_index("id")
engines = rd("engines").set_index("id")
emfr = rd("engine-manufacturers").set_index("id")
sec = rd("seasons-entrants-chassis")
see = rd("seasons-entrants-engines")

# ---------- results that count as a race entry (drop DNQ/DNPQ/EX/DNP, one row per driver per race)
res = results[~results.positionText.isin(["DNQ", "DNPQ", "EX", "DNP"])].copy()
res = res.sort_values(["raceId", "positionDisplayOrder"]).drop_duplicates(["raceId", "driverId"])
held = races[races.id.isin(res.raceId)].copy()
date_of = held.set_index("id").date

# ---------- Circuit
circ = circ[circ.id.isin(held.circuitId)].reset_index(drop=True)
circ["CircuitID"] = circ.index + 1
cid = dict(zip(circ.id, circ.CircuitID))
type_map = {"RACE": "Permanent", "STREET": "Street", "ROAD": "Hybrid"}

# LapRecord: fastest race lap on the circuit's most recent layout (real F1DB data); mock if none recorded
fl = flaps.merge(races[["id", "circuitId", "circuitLayoutId"]], left_on="raceId", right_on="id")
latest_layout = races.sort_values("date").groupby("circuitId").circuitLayoutId.last()
lap_record, lap_record_mock = {}, set()
for c_id in circ.id:
    sub = fl[(fl.circuitId == c_id) & (fl.circuitLayoutId == latest_layout.get(c_id))]
    if sub.timeMillis.notna().any():
        lap_record[c_id] = ms_to_lap(sub.timeMillis.min())
    else:  # mock: ~ length / 200 km/h average
        length = circ.loc[circ.id == c_id, "length"].iat[0]
        lap_record[c_id] = ms_to_lap(length / 200 * 3600 * 1000 * rng.uniform(0.95, 1.05))
        lap_record_mock.add(c_id)

Circuit = pd.DataFrame({
    "CircuitID": circ.CircuitID,
    "Name": circ.name,
    "Type": circ.type.map(type_map),
    "LengthPerLap": circ.length.round(3),
    "NumberOfTurns": circ.turns,
    "Country": circ.countryId.map(countries.name),
    "City": circ.placeName,
    "LapRecord": circ.id.map(lap_record),
})

# ---------- Season
POINTS = [(1950, 1959, "8-6-4-3-2"), (1960, 1960, "8-6-4-3-2-1"), (1961, 1990, "9-6-4-3-2-1"),
          (1991, 2002, "10-6-4-3-2-1"), (2003, 2009, "10-8-6-5-4-3-2-1"),
          (2010, 2100, "25-18-15-12-10-8-6-4-2-1")]
def points_for(y):
    return next(p for a, b, p in POINTS if a <= y <= b)
sched = races.groupby("year").date.agg(["min", "max"])  # full calendar, incl. races not yet run
Season = pd.DataFrame({"Year": sched.index, "StartDate": sched["min"].values,
                       "EndDate": sched["max"].values,
                       "PointsSystem": [points_for(y) for y in sched.index]})

# ---------- GrandPrix (Weather is mock; wetter circuits get a higher wet/mixed chance)
WET_PRONE = {"spa-francorchamps", "silverstone", "interlagos", "suzuka", "nurburgring",
             "hungaroring", "zandvoort", "fuji", "montreal", "sepang", "shanghai", "imola"}
def weather(circuit):
    p_wet, p_mix = (0.20, 0.20) if circuit in WET_PRONE else (0.07, 0.10)
    x = rng.random()
    return "Wet" if x < p_wet else "Mixed" if x < p_wet + p_mix else "Dry"
held = held.sort_values("id")
GrandPrix = pd.DataFrame({
    "GrandPrixID": held.id,
    "Year": held.year,
    "CircuitID": held.circuitId.map(cid),
    "Name": held.grandPrixId.map(gps.fullName),
    "Date": held.date,
    "Weather": [weather(c) for c in held.circuitId],
    "Laps": held.laps,
    "Round": held["round"],
})

# ---------- Team
team_ids = sorted(res.constructorId.unique())
first_year = res.groupby("constructorId").year.min()
CURRENT_CITY = {"mclaren": "Woking", "ferrari": "Maranello", "mercedes": "Brackley",
                "red-bull": "Milton Keynes", "williams": "Grove", "aston-martin": "Silverstone",
                "alpine": "Enstone", "haas": "Kannapolis", "racing-bulls": "Faenza",
                "audi": "Hinwil", "cadillac": "Fishers"}
MOCK_CITIES = {
    "united-kingdom": ["Silverstone", "Brackley", "Woking", "Banbury", "Oxford", "Norwich", "Slough", "Guildford", "Coventry", "Northampton"],
    "italy": ["Modena", "Maranello", "Turin", "Milan", "Bologna", "Faenza", "Monza", "Varano"],
    "france": ["Paris", "Magny-Cours", "Le Mans", "Viry-Châtillon", "Lyon", "Clermont-Ferrand"],
    "germany": ["Stuttgart", "Munich", "Cologne", "Ingolstadt", "Nürburg", "Hockenheim"],
    "united-states-of-america": ["Indianapolis", "Charlotte", "Los Angeles", "Detroit", "Torrance", "Mooresville"],
    "switzerland": ["Hinwil", "Zurich", "Geneva", "Bern"],
    "japan": ["Tokyo", "Suzuka", "Sakura", "Wako"],
    "netherlands": ["Zandvoort", "Amsterdam", "Eindhoven"],
}
FIRST = ["James", "Marco", "Pierre", "Hans", "Robert", "Luca", "Thomas", "Frank", "Paul", "Henri",
         "Giorgio", "Peter", "Klaus", "David", "Michael", "John", "Carlo", "Jean", "Stefan", "Alan",
         "Sophie", "Laura", "Claire", "Anna", "Maria", "Elena", "Kate", "Julia", "Ken", "Yuki"]
LAST = ["Hartley", "Bianchi", "Moreau", "Keller", "Whitmore", "Ferraro", "Lindqvist", "Dupont",
        "Brenner", "Ashford", "Russo", "Delacroix", "Hoffmann", "Caldwell", "Marchetti", "Fontaine",
        "Becker", "Pemberton", "Rinaldi", "Laurent", "Sato", "Vogel", "Harrington", "Conti", "Garnier",
        "Okafor", "Novak", "Lambert", "Strand", "Wexford"]
Team = pd.DataFrame({"key": team_ids})
Team["TeamID"] = Team.index + 1
Team["Name"] = Team.key.map(cons.name)
Team["PrincipalFirstName"] = [rng.choice(FIRST) for _ in team_ids]
Team["PrincipalLastName"] = [rng.choice(LAST) for _ in team_ids]
Team["FoundedYear"] = Team.key.map(first_year)  # proxy: first F1 race season
Team["Country"] = Team.key.map(cons.countryId).map(countries.name)
def team_city(k):
    if k in CURRENT_CITY: return CURRENT_CITY[k]
    cty = cons.countryId.get(k)
    pool = MOCK_CITIES.get(cty)
    if pool: return rng.choice(pool)
    # fallback: the country's most common circuit town, else country name
    towns = circ.loc[circ.countryId == cty, "placeName"]
    return towns.iat[0] if len(towns) else countries.name.get(cty)
Team["City"] = Team.key.map(team_city)
tid = dict(zip(Team.key, Team.TeamID))

# ---------- Driver
drv_ids = sorted(res.driverId.unique())
D = drv.loc[drv_ids]
Driver = pd.DataFrame({
    "DriverID": range(1, len(drv_ids) + 1),
    "FirstName": D.firstName.values,
    "LastName": D.lastName.values,
    "Nationality": D.nationalityCountryId.map(countries.demonym).values,
    "DateOfBirth": D.dateOfBirth.values,
    "CarNumber": D.permanentNumber.astype("Int64").values,
})
did = dict(zip(drv_ids, Driver.DriverID))

# ---------- Vehicle: one per (year, constructor, chassis); engine from the same entry
res["engKey"] = res.year.astype(str) + "|" + res.constructorId + "|" + res.engineManufacturerId
sec["engKey"] = sec.year.astype(str) + "|" + sec.constructorId + "|" + sec.engineManufacturerId
see["engKey"] = see.year.astype(str) + "|" + see.constructorId + "|" + see.engineManufacturerId
sec = sec[sec.constructorId.isin(tid)]
veh = sec.drop_duplicates(["year", "constructorId", "chassisId"]).reset_index(drop=True)
eng_by_key = see.drop_duplicates("engKey").set_index("engKey").engineId
# Weight (mock): era minimum weight + 0-12 kg
ERA_WEIGHT = [(1950, 1960, 640), (1961, 1965, 460), (1966, 1972, 510), (1973, 1980, 580),
              (1981, 1994, 545), (1995, 2003, 600), (2004, 2009, 605), (2010, 2010, 620),
              (2011, 2013, 640), (2014, 2016, 695), (2017, 2018, 730), (2019, 2021, 746),
              (2022, 2025, 798), (2026, 2100, 768)]
def weight(y):
    base = next(w for a, b, w in ERA_WEIGHT if a <= y <= b)
    return round(base + rng.uniform(0, 12), 2)
used_chassis_no = set()
def chassis_no(name, y):
    stem = re.sub(r"[^A-Z0-9]", "", str(name).upper())[:10] or "CH"
    n = 1
    while f"{stem}{str(y)[2:]}{n:02d}" in used_chassis_no: n += 1
    s = f"{stem}{str(y)[2:]}{n:02d}"
    used_chassis_no.add(s); return s
Vehicle = pd.DataFrame({
    "VehicleID": veh.index + 1,
    "TeamID": veh.constructorId.map(tid),
    "ModelYear": veh.year,
    "ChassisName": veh.chassisId.map(chassis.name),
    "ChassisNumber": [chassis_no(chassis.name.get(c), y) for c, y in zip(veh.chassisId, veh.year)],
    "EngineModel": veh.engKey.map(eng_by_key).map(engines.fullName),
    "Weight": [weight(y) for y in veh.year],
})
veh["VehicleID"] = Vehicle.VehicleID

# Assign each result a vehicle. Where a team ran several chassis in a season, F1DB doesn't say which
# car was used in which race, so the season's races are split across them in listed order.
veh_by_key = veh.groupby("engKey").VehicleID.apply(list).to_dict()
veh_by_tc = veh.groupby(veh.year.astype(str) + "|" + veh.constructorId).VehicleID.apply(list).to_dict()
team_rounds = res.groupby(["year", "constructorId"])["round"].apply(lambda s: sorted(s.unique())).to_dict()
def pick_vehicle(r):
    opts = veh_by_key.get(r.engKey) or veh_by_tc.get(f"{r.year}|{r.constructorId}")
    if not opts: return None
    rounds = team_rounds[(r.year, r.constructorId)]
    idx = rounds.index(r["round"]) * len(opts) // len(rounds)
    return opts[idx]
res["VehicleID"] = res.apply(pick_vehicle, axis=1)

# Vehicles missing from the entrants list: add a placeholder vehicle per (year, team)
miss = res[res.VehicleID.isna()]
for (y, c), _ in miss.groupby(["year", "constructorId"]):
    vid = int(Vehicle.VehicleID.max()) + 1
    name = cons.name[c]
    Vehicle.loc[len(Vehicle)] = [vid, tid[c], y, name, chassis_no(name, y), None, weight(y)]
    res.loc[(res.year == y) & (res.constructorId == c) & res.VehicleID.isna(), "VehicleID"] = vid
res["VehicleID"] = res.VehicleID.astype(int)
Vehicle["VehicleID"] = Vehicle.VehicleID.astype(int)

# ---------- GrandPrixResult
grid_pos = grid.drop_duplicates(["raceId", "driverId"]).set_index(["raceId", "driverId"])
def grid_of(r):
    k = (r.raceId, r.driverId)
    if k in grid_pos.index:
        g = grid_pos.loc[k]
        if g.positionText == "PL": return 0
        if pd.notna(g.positionNumber): return int(g.positionNumber)
    if r.gridPositionText == "PL": return 0
    return int(r.gridPositionNumber) if pd.notna(r.gridPositionNumber) else None
res["Grid"] = res.apply(grid_of, axis=1)

def status(t):
    return "Finished" if str(t).isdigit() else t
res["Status"] = res.positionText.map(status)
res["FinishPosition"] = res.positionNumber.astype("Int64")
res["LapsCompleted"] = res.laps.fillna(0).astype(int)
res["Points"] = res.points.fillna(0)

# TotalTime: only real for classified finishers on the lead lap (F1DB gives it as H:MM:SS.sss)
def total_time(r):
    if pd.isna(r.timeMillis) or not str(r.positionText).isdigit(): return None
    ms = int(r.timeMillis); h, rem = divmod(ms, 3600000); m, rem = divmod(rem, 60000)
    return f"{h}:{m:02d}:{rem // 1000:02d}.{rem % 1000:03d}"
res["TotalTime"] = res.apply(total_time, axis=1)

# FastestLap: real where recorded; otherwise mock = race's quickest known lap * (1 + 0.5-5%),
# or (winner time / laps) * 0.98 when the race has no lap data at all. Drivers with 0 laps stay NULL.
fl_ms = flaps.drop_duplicates(["raceId", "driverId"]).set_index(["raceId", "driverId"]).timeMillis
race_best = flaps.groupby("raceId").timeMillis.min()
winner_avg = res[res.positionNumber == 1].set_index("raceId").apply(
    lambda r: r.timeMillis / r.laps if pd.notna(r.timeMillis) and r.laps else np.nan, axis=1)
res["FLmock"] = False
def fastest(r):
    k = (r.raceId, r.driverId)
    if k in fl_ms.index and pd.notna(fl_ms[k]): return ms_to_lap(fl_ms[k])
    if r.LapsCompleted == 0: return None
    base = race_best.get(r.raceId)
    if pd.isna(base) if base is not None else True:
        wa = winner_avg.get(r.raceId)
        if wa is None or pd.isna(wa): return None
        base = wa * 0.98
    return ms_to_lap(base * (1 + rng.uniform(0.005, 0.05)))
res["FastestLap"] = res.apply(fastest, axis=1)

# Shared drives (mostly 1950s) credit two drivers with one finish position, which breaks
# UNIQUE (GrandPrixID, FinishPosition): keep it on the first-listed driver, NULL it for co-drivers.
res.loc[res.FinishPosition.notna() & res.duplicated(["raceId", "FinishPosition"]), "FinishPosition"] = pd.NA
# Same for grid slots (business rule): keep the starter's slot, drop the duplicate on a DNS entry.
dup = res.Grid.gt(0) & res.duplicated(["raceId", "Grid"], keep=False)
res.loc[dup & (res.Status == "DNS"), "Grid"] = None

GrandPrixResult = pd.DataFrame({
    "DriverID": res.driverId.map(did),
    "GrandPrixID": res.raceId,
    "VehicleID": res.VehicleID,
    "FastestLap": res.FastestLap,
    "TotalTime": res.TotalTime,
    "LapsCompleted": res.LapsCompleted,
    "GridPosition": res.Grid.astype("Int64"),
    "FinishPosition": res.FinishPosition,
    "Status": res.Status,
    "Points": res.Points,
})

# ---------- Employ: a stint runs from a driver's first to last race with a team without switching teams.
# EndDate is NULL if the stint includes the latest race in the data (currently employed).
latest = res.raceId.max()
emp_rows = []
for d, g in res.sort_values("raceId").groupby("driverId"):
    stint_c, start, end, last_race = None, None, None, None
    for _, r in g.iterrows():
        if r.constructorId != stint_c:
            if stint_c: emp_rows.append((stint_c, d, start, end, last_race))
            stint_c, start = r.constructorId, date_of[r.raceId]
        end, last_race = date_of[r.raceId], r.raceId
    emp_rows.append((stint_c, d, start, end, last_race))
Employ = pd.DataFrame([{"TeamID": tid[c], "DriverID": did[d], "StartDate": s,
                        "EndDate": None if lr == latest else e} for c, d, s, e, lr in emp_rows])
Employ = Employ.drop_duplicates(["TeamID", "DriverID", "StartDate"])

# ---------- EngineSupplier: the engine make a team raced most that season
es = res.groupby(["constructorId", "year"]).engineManufacturerId.agg(lambda s: s.value_counts().index[0]).reset_index()
EngineSupplier = pd.DataFrame({"TeamID": es.constructorId.map(tid), "Year": es.year,
                               "Name": es.engineManufacturerId.map(emfr.name)})

# ---------- write
tables = {"Circuit": Circuit, "Season": Season, "GrandPrix": GrandPrix, "Team": Team.drop(columns="key"),
          "Driver": Driver, "Vehicle": Vehicle, "GrandPrixResult": GrandPrixResult,
          "Employ": Employ, "EngineSupplier": EngineSupplier}
for name, df in tables.items():
    df.to_csv(os.path.join(OUT, f"{name}.csv"), index=False)
    print(f"{name:16s} {len(df):>6,} rows")
print(f"LapRecord mocked for {len(lap_record_mock)} circuits; "
      f"FastestLap real {res.FastestLap.notna().sum() - (~res.set_index(['raceId','driverId']).index.isin(fl_ms.index) & res.FastestLap.notna()).sum():,}")
