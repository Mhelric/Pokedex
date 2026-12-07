# Builds data/trainers.json:  python scripts/build-trainers.py data/trainers.json
import json, sys
# Rosters written from the main games; team strings are "speciesId:level".
# Regional forms use their base species (the sim has no form data).
G=[]
def game(id,name,region,gen,color,groups): G.append(dict(id=id,name=name,region=region,gen=gen,color=color,groups=groups))
def T(name,title,type_,team,sprite=None,badge=None):
    d=dict(name=name,title=title,team=team)
    if type_: d["type"]=type_
    d["sprite"]=sprite or name.lower().replace(" ","").replace(".","").replace("&","and").replace("'","")
    if badge: d["badge"]=badge
    return d
def grp(kind,label,ts): return dict(kind=kind,label=label,trainers=ts)

game("rb","Red & Blue","Kanto",1,"#e3350d",[
 grp("gym","Gym Leaders",[
  T("Brock","Gym Leader","rock","74:12 95:14",badge="Boulder Badge"),
  T("Misty","Gym Leader","water","120:18 121:21",badge="Cascade Badge"),
  T("Lt. Surge","Gym Leader","electric","100:21 25:18 26:24",sprite="ltsurge",badge="Thunder Badge"),
  T("Erika","Gym Leader","grass","71:29 114:24 45:29",badge="Rainbow Badge"),
  T("Koga","Gym Leader","poison","109:37 89:39 109:37 110:43",badge="Soul Badge"),
  T("Sabrina","Gym Leader","psychic","64:38 122:37 49:38 65:43",badge="Marsh Badge"),
  T("Blaine","Gym Leader","fire","58:42 77:40 78:42 59:47",badge="Volcano Badge"),
  T("Giovanni","Gym Leader","ground","111:45 51:42 31:44 34:45 112:50",badge="Earth Badge")]),
 grp("e4","Elite Four",[
  T("Lorelei","Elite Four","ice","87:54 91:53 80:54 124:56 131:56"),
  T("Bruno","Elite Four","fighting","95:53 107:55 106:55 95:56 68:58"),
  T("Agatha","Elite Four","ghost","94:56 42:56 93:55 24:58 94:60"),
  T("Lance","Elite Four","dragon","130:58 148:56 148:56 142:60 149:62")]),
 grp("champion","Champion",[T("Blue","Champion",None,"18:61 65:59 112:61 103:61 130:63 6:65")]),
 grp("rival","Rival",[T("Blue","Rival",None,"18:47 65:47 112:45 103:45 130:47 6:53",sprite="blue")])])

game("gs","Gold & Silver","Johto",2,"#b69e00",[
 grp("gym","Gym Leaders",[
  T("Falkner","Gym Leader","flying","16:7 17:9",badge="Zephyr Badge"),
  T("Bugsy","Gym Leader","bug","11:14 14:14 123:16",badge="Hive Badge"),
  T("Whitney","Gym Leader","normal","35:18 241:20",badge="Plain Badge"),
  T("Morty","Gym Leader","ghost","92:21 93:21 93:23 94:25",badge="Fog Badge"),
  T("Chuck","Gym Leader","fighting","57:27 62:30",badge="Storm Badge"),
  T("Jasmine","Gym Leader","steel","81:30 81:30 208:35",badge="Mineral Badge"),
  T("Pryce","Gym Leader","ice","86:27 87:29 221:31",badge="Glacier Badge"),
  T("Clair","Gym Leader","dragon","148:37 148:37 148:37 230:40",badge="Rising Badge")]),
 grp("e4","Elite Four",[
  T("Will","Elite Four","psychic","178:40 124:41 103:41 80:41 178:42"),
  T("Koga","Elite Four","poison","168:40 49:41 205:43 89:42 169:44"),
  T("Bruno","Elite Four","fighting","237:42 106:42 107:42 95:43 68:46"),
  T("Karen","Elite Four","dark","197:42 45:42 94:45 198:44 229:47")]),
 grp("champion","Champion",[T("Lance","Champion","dragon","130:44 149:47 149:47 142:46 6:46 149:50")]),
 grp("rival","Rival",[T("Silver","Rival",None,"215:36 42:38 82:37 93:37 64:37 160:40")]),
 grp("special","Mt. Silver",[T("Red","Pokémon Trainer",None,"25:81 196:73 143:75 3:77 6:77 9:77")])])

def hoenn_gyms(eighth):
    return [
  T("Roxanne","Gym Leader","rock","74:12 299:15",badge="Stone Badge"),
  T("Brawly","Gym Leader","fighting","66:17 296:18",badge="Knuckle Badge"),
  T("Wattson","Gym Leader","electric","81:22 100:20 82:23",badge="Dynamo Badge"),
  T("Flannery","Gym Leader","fire","218:26 218:26 324:28",badge="Heat Badge"),
  T("Norman","Gym Leader","normal","327:28 288:30 289:31",badge="Balance Badge"),
  T("Winona","Gym Leader","flying","277:31 279:30 227:32 334:33",badge="Feather Badge"),
  T("Tate & Liza","Gym Leaders","psychic","337:42 338:42",sprite="tate",badge="Mind Badge"),
  eighth]
hoenn_e4=grp("e4","Elite Four",[
  T("Sidney","Elite Four","dark","262:46 332:46 275:48 319:48 359:49"),
  T("Phoebe","Elite Four","ghost","356:48 354:49 302:50 354:49 356:51"),
  T("Glacia","Elite Four","ice","364:50 362:50 364:52 362:52 365:53"),
  T("Drake","Elite Four","dragon","372:52 334:54 330:53 330:53 373:55")])
game("rs","Ruby & Sapphire","Hoenn",3,"#a00000",[
 grp("gym","Gym Leaders",hoenn_gyms(T("Wallace","Gym Leader","water","370:40 340:40 364:40 119:42 350:43",badge="Rain Badge"))),
 hoenn_e4,
 grp("champion","Champion",[T("Steven","Champion","steel","227:57 344:55 306:56 346:56 348:56 376:58")]),
 grp("rival","Rival",[T("May","Rival",None,"357:31 272:32 256:34",sprite="may")])])
game("e","Emerald","Hoenn",3,"#00a000",[
 grp("gym","Gym Leaders",hoenn_gyms(T("Juan","Gym Leader","water","370:41 340:41 364:43 342:43 230:46",badge="Rain Badge"))),
 hoenn_e4,
 grp("champion","Champion",[T("Wallace","Champion","water","321:57 73:55 272:56 340:56 130:56 350:58")]),
 grp("special","Battle Tower",[T("Steven","Pokémon Trainer","steel","227:77 344:75 306:76 346:76 348:76 376:78")])])

game("dp","Diamond & Pearl","Sinnoh",4,"#5a6fbf",[
 grp("gym","Gym Leaders",[
  T("Roark","Gym Leader","rock","74:12 95:12 408:14",badge="Coal Badge"),
  T("Gardenia","Gym Leader","grass","420:19 387:19 407:22",badge="Forest Badge"),
  T("Maylene","Gym Leader","fighting","307:27 67:27 448:30",badge="Cobble Badge"),
  T("Crasher Wake","Gym Leader","water","130:27 195:27 419:30",sprite="crasherwake",badge="Fen Badge"),
  T("Fantina","Gym Leader","ghost","355:32 93:34 429:36",badge="Relic Badge"),
  T("Byron","Gym Leader","steel","436:36 208:36 411:39",badge="Mine Badge"),
  T("Candice","Gym Leader","ice","215:38 221:38 460:40 478:42",badge="Icicle Badge"),
  T("Volkner","Gym Leader","electric","26:46 424:47 224:47 405:49",badge="Beacon Badge")]),
 grp("e4","Elite Four",[
  T("Aaron","Elite Four","bug","269:53 267:53 416:54 214:54 452:57"),
  T("Bertha","Elite Four","ground","195:55 185:56 76:56 340:55 450:59"),
  T("Flint","Elite Four","fire","78:58 208:57 426:58 428:57 392:61"),
  T("Lucian","Elite Four","psychic","122:59 203:59 308:60 65:60 437:63")]),
 grp("champion","Champion",[T("Cynthia","Champion",None,"442:61 407:60 423:60 448:63 350:63 445:66")]),
 grp("rival","Rival",[T("Barry","Rival",None,"398:48 419:47 407:47 143:51 214:49 392:53")])])
game("pt","Platinum","Sinnoh",4,"#7b7b7b",[
 grp("gym","Gym Leaders",[
  T("Roark","Gym Leader","rock","74:12 95:12 408:14",badge="Coal Badge"),
  T("Gardenia","Gym Leader","grass","420:20 387:20 407:22",badge="Forest Badge"),
  T("Fantina","Gym Leader","ghost","355:24 93:24 429:26",badge="Relic Badge"),
  T("Maylene","Gym Leader","fighting","307:28 67:29 448:32",badge="Cobble Badge"),
  T("Crasher Wake","Gym Leader","water","130:33 195:34 419:37",sprite="crasherwake",badge="Fen Badge"),
  T("Byron","Gym Leader","steel","436:37 208:38 411:41",badge="Mine Badge"),
  T("Candice","Gym Leader","ice","215:40 308:40 478:42 460:44",badge="Icicle Badge"),
  T("Volkner","Gym Leader","electric","135:46 26:46 405:49 466:50",badge="Beacon Badge")]),
 grp("e4","Elite Four",[
  T("Aaron","Elite Four","bug","469:49 212:49 416:50 214:51 452:53"),
  T("Bertha","Elite Four","ground","340:50 472:53 450:52 76:52 464:55"),
  T("Flint","Elite Four","fire","229:52 136:55 78:53 392:55 467:57"),
  T("Lucian","Elite Four","psychic","122:53 196:55 437:54 65:56 475:59")]),
 grp("champion","Champion",[T("Cynthia","Champion",None,"442:58 407:58 468:60 448:60 350:58 445:62")]),
 grp("rival","Rival",[T("Barry","Rival",None,"398:48 419:47 407:47 143:51 214:49 392:53")])])

game("bw","Black & White","Unova",5,"#444444",[
 grp("gym","Gym Leaders",[
  T("Cilan","Gym Leader","grass","506:12 511:14",badge="Trio Badge"),
  T("Chili","Gym Leader","fire","506:12 513:14",badge="Trio Badge"),
  T("Cress","Gym Leader","water","506:12 515:14",badge="Trio Badge"),
  T("Lenora","Gym Leader","normal","507:18 505:20",badge="Basic Badge"),
  T("Burgh","Gym Leader","bug","544:21 557:21 542:23",badge="Insect Badge"),
  T("Elesa","Gym Leader","electric","587:25 587:25 523:27",badge="Bolt Badge"),
  T("Clay","Gym Leader","ground","552:29 536:29 530:31",badge="Quake Badge"),
  T("Skyla","Gym Leader","flying","528:33 521:33 581:35",badge="Jet Badge"),
  T("Brycen","Gym Leader","ice","583:37 615:37 614:39",badge="Freeze Badge"),
  T("Drayden","Gym Leader","dragon","611:41 621:41 612:43",badge="Legend Badge"),
  T("Iris","Gym Leader","dragon","611:41 621:41 612:43",badge="Legend Badge")]),
 grp("e4","Elite Four",[
  T("Shauntal","Elite Four","ghost","563:48 593:48 623:48 609:50"),
  T("Grimsley","Elite Four","dark","560:48 510:48 553:48 625:50"),
  T("Caitlin","Elite Four","psychic","579:48 518:48 561:48 576:50"),
  T("Marshal","Elite Four","fighting","538:48 539:48 620:48 534:50")]),
 grp("champion","Champion",[T("Alder","Champion",None,"617:75 626:75 621:75 584:75 589:75 637:77")]),
 grp("rival","Rival",[
  T("Cheren","Rival",None,"521:41 512:41 510:41 500:43"),
  T("N","King of Team Plasma",None,"644:52 565:50 584:50 567:50 571:50 601:50")])])
game("b2w2","Black 2 & White 2","Unova",5,"#1c3c6e",[
 grp("gym","Gym Leaders",[
  T("Cheren","Gym Leader","normal","504:11 506:13",badge="Basic Badge"),
  T("Roxie","Gym Leader","poison","109:16 544:18",badge="Toxic Badge"),
  T("Burgh","Gym Leader","bug","541:22 557:22 542:24",badge="Insect Badge"),
  T("Elesa","Gym Leader","electric","587:28 180:28 523:30",badge="Bolt Badge"),
  T("Clay","Gym Leader","ground","552:31 28:31 530:33",badge="Quake Badge"),
  T("Skyla","Gym Leader","flying","528:37 227:37 581:39",badge="Jet Badge"),
  T("Drayden","Gym Leader","dragon","621:46 330:46 612:48",badge="Legend Badge"),
  T("Marlon","Gym Leader","water","565:49 321:49 593:51",badge="Wave Badge")]),
 grp("e4","Elite Four",[
  T("Shauntal","Elite Four","ghost","563:56 426:56 623:56 609:58"),
  T("Grimsley","Elite Four","dark","510:56 560:56 553:56 625:58"),
  T("Caitlin","Elite Four","psychic","518:56 561:56 579:56 576:58"),
  T("Marshal","Elite Four","fighting","538:56 539:56 620:56 534:58")]),
 grp("champion","Champion",[T("Iris","Champion","dragon","635:57 621:57 567:57 306:57 131:57 612:59")]),
 grp("rival","Rival",[T("Hugh","Rival",None,"521:55 514:55 626:55 330:55 503:57")])])

game("xy","X & Y","Kalos",6,"#025da6",[
 grp("gym","Gym Leaders",[
  T("Viola","Gym Leader","bug","283:10 666:12",badge="Bug Badge"),
  T("Grant","Gym Leader","rock","698:25 696:25",badge="Cliff Badge"),
  T("Korrina","Gym Leader","fighting","619:29 67:28 701:32",badge="Rumble Badge"),
  T("Ramos","Gym Leader","grass","189:30 70:31 673:34",badge="Plant Badge"),
  T("Clemont","Gym Leader","electric","587:35 82:35 695:37",badge="Voltage Badge"),
  T("Valerie","Gym Leader","fairy","303:38 122:39 700:42",badge="Fairy Badge"),
  T("Olympia","Gym Leader","psychic","561:44 199:45 678:48",badge="Psychic Badge"),
  T("Wulfric","Gym Leader","ice","460:56 615:55 713:59",badge="Iceberg Badge")]),
 grp("e4","Elite Four",[
  T("Malva","Elite Four","fire","668:63 324:63 609:63 663:65"),
  T("Siebold","Elite Four","water","693:63 130:63 121:63 689:65"),
  T("Wikstrom","Elite Four","steel","707:63 476:63 212:63 681:65"),
  T("Drasna","Elite Four","dragon","691:63 621:63 334:63 715:65")]),
 grp("champion","Champion",[T("Diantha","Champion",None,"701:64 697:65 699:65 711:65 706:66 282:68")]),
 grp("rival","Rival",[T("Serena","Rival",None,"678:57 359:57 135:57 334:57 655:59")])])

game("sm","Sun & Moon","Alola",7,"#f1912b",[
 grp("gym","Island Kahunas",[
  T("Hala","Kahuna","fighting","56:14 296:14 739:15",badge="Melemele Island"),
  T("Olivia","Kahuna","rock","299:26 525:26 745:27",badge="Akala Island"),
  T("Nanu","Kahuna","dark","302:38 552:38 53:39",badge="Ula'ula Island"),
  T("Hapu","Kahuna","ground","51:47 423:47 330:47 750:48",badge="Poni Island")]),
 grp("e4","Elite Four",[
  T("Hala","Elite Four","fighting","297:54 57:54 760:54 62:54 740:55"),
  T("Olivia","Elite Four","rock","369:54 703:54 76:54 476:54 745:55"),
  T("Acerola","Elite Four","ghost","302:54 426:54 781:54 478:54 770:55"),
  T("Kahili","Elite Four","flying","227:54 169:54 741:54 630:54 733:55")]),
 grp("champion","Champion",[T("Kukui","Professor",None,"745:57 38:56 628:56 462:56 143:56 730:58")]),
 grp("rival","Rival",[T("Hau","Rival",None,"26:58 775:58 715:58 134:58 724:60")])])

game("swsh","Sword & Shield","Galar",8,"#00a1e9",[
 grp("gym","Gym Leaders",[
  T("Milo","Gym Leader","grass","829:19 830:20",badge="Grass Badge"),
  T("Nessa","Gym Leader","water","118:22 846:23 834:24",badge="Water Badge"),
  T("Kabu","Gym Leader","fire","38:25 59:25 851:27",badge="Fire Badge"),
  T("Bea","Gym Leader","fighting","237:34 675:34 865:35 68:36",badge="Fighting Badge"),
  T("Allister","Gym Leader","ghost","562:34 778:34 864:35 94:36",badge="Ghost Badge"),
  T("Opal","Gym Leader","fairy","110:36 303:36 468:37 869:38",badge="Fairy Badge"),
  T("Gordie","Gym Leader","rock","689:40 213:40 874:41 839:42",badge="Rock Badge"),
  T("Melony","Gym Leader","ice","873:40 555:40 875:41 131:42",badge="Ice Badge"),
  T("Piers","Gym Leader","dark","560:44 687:45 435:45 862:46",badge="Dark Badge"),
  T("Raihan","Gym Leader","dragon","526:46 330:47 844:46 884:48",badge="Dragon Badge")]),
 grp("e4","Champion Cup",[
  T("Marnie","Rival","dark","510:47 454:47 560:47 877:48 861:49"),
  T("Bede","Rival","fairy","303:52 576:52? 778:52 858:53".replace("?","")),
  T("Hop","Rival",None,"831:59 823:59 871:58 143:58 812:60")]),
 grp("champion","Champion",[T("Leon","Champion",None,"681:62 887:62 612:63 537:64 866:64 6:65")])])

game("sv","Scarlet & Violet","Paldea",9,"#cc2e43",[
 grp("gym","Gym Leaders",[
  T("Katy","Gym Leader","bug","919:14 917:14 216:15"),
  T("Brassius","Gym Leader","grass","548:16 928:16 185:17"),
  T("Iono","Gym Leader","electric","940:23 939:23 404:23 429:24"),
  T("Kofu","Gym Leader","water","976:29 961:29 740:30"),
  T("Larry","Gym Leader","normal","775:35 982:35 398:36"),
  T("Ryme","Gym Leader","ghost","354:41 778:41 972:41 849:42"),
  T("Tulip","Gym Leader","psychic","981:44 282:44 956:44 671:45"),
  T("Grusha","Gym Leader","ice","873:47 614:47 975:47 334:48")]),
 grp("e4","Elite Four",[
  T("Rika","Elite Four","ground","340:57 323:57 232:57 51:57 980:58"),
  T("Poppy","Elite Four","steel","879:58 462:58 437:58 823:58 959:59"),
  T("Larry","Elite Four","flying","357:59 741:59 334:59 398:59 973:60"),
  T("Hassel","Elite Four","dragon","715:60 612:60 691:60 841:60 998:61")]),
 grp("champion","Champion",[T("Geeta","Top Champion",None,"956:61 673:61 976:61 713:61 983:61 970:62")]),
 grp("rival","Rival",[T("Nemona","Rival",None,"745:65 706:65 982:65 968:65 923:65 908:66",sprite="nemona-v")])])

import copy
G=copy.deepcopy(G)
# expand teams into arrays
for g in G:
    g["groups"]=copy.deepcopy(g["groups"])
    for gr in g["groups"]:
        for t in gr["trainers"]:
            t["team"]=[[int(a),int(b)] for a,b in (x.split(":") for x in t["team"].split())]
            assert all(1<=a<=1025 and 1<=b<=100 for a,b in t["team"]), (t["name"],t["team"])
json.dump({"version":1,"games":G},open(sys.argv[1],"w",encoding="utf-8"),ensure_ascii=False,separators=(",",":"))
print(len(G), sum(len(gr["trainers"]) for g in G for gr in g["groups"]))
