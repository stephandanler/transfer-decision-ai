import csv, json
TEAM_MIN = 56*90  # 56 matches all comps 2025/26 (38 Liga, 14 UCL, 2 Copa, 2 Supercopa), fbref
# player, pos, age_at_1Jul2026, contract_end, minutes_2526, status_factor_2627, departing_prob
P = [
("Courtois","GK",34,2027,4005,1,0),("Lunin","GK",27,2030,1035,1,0),
("Carvajal","RB",34,2026,1090,1,1),("Alexander-Arnold","RB",27,2031,1790,1,0),
("Militao","CB",28,2028,1528,1,0),("Rudiger","CB",33,2026,2188,1,0.5),("Alaba","CB",34,2026,581,1,1),
("Huijsen","CB",21,2030,3032,1,0),("Asencio","CB",23,2031,2511,1,0),
("Mendy","LB",31,2028,454,0.6,0),("Carreras","LB",23,2031,3398,1,0),("Fran Garcia","LB",26,2027,1354,1,0),
("Valverde","CM",28,2029,4148,1,0),("Tchouameni","CM",26,2028,3932,1,0),("Camavinga","CM",23,2029,2200,1,0),
("Ceballos","CM",29,2027,830,1,0.5),("Bellingham","CM",23,2029,2720,1,0),("Guler","CM",21,2029,3232,1,0),("Thiago Pitarch","CM",18,2027,810,1,0),
("Vinicius","W",26,2027,4235,1,0),("Rodrygo","W",25,2028,1115,0.5,0),("Brahim","W",26,2027,1673,1,0),("Mastantuono","W",18,2031,1483,1,0),
("Mbappe","CF",27,2029,3616,1,0),("Gonzalo","CF",22,2030,1482,1,0),("Endrick","CF",20,2030,100,1,0),
]
SLOTS={"GK":1,"RB":1,"CB":2,"LB":1,"CM":3,"W":2,"CF":1}
DEPTH=1.5  # required player-equivalents per outfield slot (starter + half backup); GK=1.0 (keepers do not rotate) -- ASSUMPTION
W=dict(gap=0.40,dep=0.30,contract=0.15,age=0.15)
rows=[]
for pos,s in SLOTS.items():
    pl=[p for p in P if p[1]==pos]
    av={p[0]:p[4]/TEAM_MIN for p in pl}
    tot=sum(av.values()) or 1
    supply=sum(av[p[0]]*p[5]*(1-p[6]) for p in pl)
    gap=max(0.0,1-supply/(s*(1.0 if pos=="GK" else DEPTH)))
    dep=min(1.0,sum(av[p[0]]*p[6] for p in pl)/s)
    contract=sum(av[p[0]] for p in pl if p[3]<=2027 and p[6]<1)/tot
    age=sum(av[p[0]] for p in pl if p[2]>=31 and p[6]<1)/tot
    N=W["gap"]*gap+W["dep"]*dep+W["contract"]*contract+W["age"]*age
    rows.append(dict(position=pos,slots=s,supply=round(supply,3),gap=round(gap,3),dep=round(dep,3),contract=round(contract,3),age=round(age,3),need=round(N,3)))
rows.sort(key=lambda r:-r["need"])
for r in rows: print(r)
with open("need_scores.csv","w",newline="") as f:
    w=csv.DictWriter(f,fieldnames=rows[0].keys()); w.writeheader(); w.writerows(rows)
with open("minutes.csv","w",newline="") as f:
    w=csv.writer(f); w.writerow(["player","pos","age_1Jul2026","contract_end_at_cutoff","minutes_2025_26_all_comps","minutes_share","availability_factor_2026_27","departure_probability"])
    for p in P: w.writerow([p[0],p[1],p[2],p[3],p[4],round(p[4]/TEAM_MIN,3),p[5],p[6]])
# sensitivity: depth 1.25 and 1.75, and weights equal
for d in (1.25,1.75):
    out=[]
    for pos,s in SLOTS.items():
        pl=[p for p in P if p[1]==pos]; av={p[0]:p[4]/TEAM_MIN for p in pl}; tot=sum(av.values())
        supply=sum(av[p[0]]*p[5]*(1-p[6]) for p in pl); gap=max(0,1-supply/(s*(1.0 if pos=="GK" else d)))
        dep=min(1,sum(av[p[0]]*p[6] for p in pl)/s)
        c=sum(av[p[0]] for p in pl if p[3]<=2027 and p[6]<1)/tot; a=sum(av[p[0]] for p in pl if p[2]>=31 and p[6]<1)/tot
        out.append((pos,round(.4*gap+.3*dep+.15*c+.15*a,3)))
    print("depth",d,sorted(out,key=lambda x:-x[1]))
