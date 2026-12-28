# -*- coding: utf-8 -*-
"""Article de la semaine : un texte court, une étude citée, affiché sur la page du jour (bloc personnalisable).
Un article par semaine (clé « semaine », lundi de la semaine visée) ; le plus récent dont la semaine est
déjà passée ou en cours s'affiche, pour ne jamais rester sans article tant qu'on n'a pas ajouté le suivant."""

ARTICLES = [
    {"id": "foot-muscu", "semaine": "2026-11-02",
     "titre": "Footballeur : la muscu ne va pas te rendre lourd",
     "texte": ("« La muscu, ça alourdit. » On l'entend encore dans beaucoup de vestiaires. En réalité, deux séances "
               "de force par semaine ne transforment pas un ailier en défenseur central : prendre du poids dépend "
               "surtout de l'alimentation.\n\n"
               "Ce que montre la science : dans une méta-analyse de 25 essais, le renforcement musculaire a divisé "
               "le risque de blessure par plus de trois.\n\n"
               "Un footballeur plus fort accélère, freine et change de direction mieux. Trois priorités en salle : "
               "les ischios, les adducteurs et la force des jambes. Le dosage dépend du poste et du moment de la "
               "saison."),
     "refs": ["Lauersen JB, Bertelsen DM, Andersen LB. The effectiveness of exercise intervention to prevent "
              "sports injuries: a systematic review and meta-analysis of randomised controlled trials. "
              "Br J Sports Med. 2014;48(11):871-877."]},
    {"id": "rugby-echauffement-commotion", "semaine": "2026-12-07",
     "titre": "Rugby : l'échauffement compte autant que la séance",
     "texte": ("Un échauffement, ce n'est pas trois tours de terrain pour « se chauffer ». Bien construit, c'est la "
               "partie de la séance qui te protège le plus, en particulier la tête et le cou.\n\n"
               "Ce que montre la science : dans un essai mené sur une saison entière chez des joueurs scolaires, un "
               "échauffement de contrôle du mouvement fait avant chaque séance (équilibre, cou, épaules, appuis, "
               "position de contact) a fait baisser le nombre de commotions en match d'environ un tiers. Chez les "
               "équipes qui le faisaient au moins trois fois par semaine, la baisse atteignait près de 60 %. Fait une "
               "fois par semaine, l'effet disparaît : c'est la régularité qui protège.\n\n"
               "Chez toi, ça donne 15 à 20 minutes avant chaque séance de rugby : montée en température, cou à deux ou "
               "contre résistance, gainage, appuis et changements de direction, puis position de plaquage à vitesse "
               "lente. Les fiches « Technique » de ton sport (savoir tomber, cou à deux, approche du plaquage) servent "
               "exactement à ça. Ne saute jamais cette partie parce que tu es en retard : c'est elle qu'il faut garder "
               "si tu dois raccourcir la séance."),
     "refs": ["Hislop MD, Stokes KA, Williams S, et al. Reducing musculoskeletal injury and concussion risk in "
              "schoolboy rugby players with a pre-activity movement control exercise programme: a cluster randomised "
              "controlled trial. Br J Sports Med. 2017;51(15):1140-1146."]},
    {"id": "hand-epaule-echauffement", "semaine": "2026-12-14",
     "titre": "Handball : ton épaule se joue avant la séance",
     "texte": ("Au handball, l'épaule qui tire encaisse des milliers de lancers par saison. La douleur arrive rarement "
               "d'un seul geste : elle s'installe, et c'est à ce moment-là qu'il est déjà tard.\n\n"
               "Ce que montre la science : chez 660 handballeurs de haut niveau suivis une saison, un programme "
               "d'épaule fait à l'échauffement a réduit d'environ 28 % les problèmes d'épaule (douleur, gêne, arrêt). "
               "Trois axes : la force des rotateurs externes, le contrôle de l'omoplate, et la mobilité en rotation "
               "externe.\n\n"
               "Chez toi, ça donne 5 à 8 minutes avant chaque séance de tir : rotations externes à l'élastique, tirage "
               "bas vers l'omoplate, puis quelques lancers progressifs avant de monter en intensité. Et un repère "
               "simple : une épaule qui tire encore la veille au réveil n'est pas une épaule prête, même si la douleur "
               "part à l'échauffement. Une douleur inhabituelle se montre à un médecin ou à un kiné, pas à un "
               "programme."),
     "refs": ["Andersson SH, Bahr R, Clarsen B, Myklebust G. Preventing overuse shoulder injuries among throwing "
              "athletes: a cluster-randomised controlled trial in 660 elite handball players. Br J Sports Med. "
              "2017;51(14):1073-1080."]},
    {"id": "fetes-balance", "semaine": "2026-12-21",
     "titre": "Les fêtes : ce que la balance dit vraiment",
     "texte": ("Entre le 24 décembre et le 1er janvier, la balance monte. C'est attendu, c'est mesuré, et ça ne veut "
               "pas dire ce qu'on croit.\n\n"
               "Ce que montre la science : 195 adultes ont été pesés régulièrement de l'automne à la fin de "
               "l'hiver, puis une dernière fois l'automne suivant. Sur la période des fêtes, la prise moyenne "
               "est de 370 g — pas les 2,3 kg qu'on répète partout. Mais elle ne repart pas : ni au printemps, "
               "ni en été. Fin février il reste 480 g de plus qu'à l'automne, et ils sont encore là l'automne "
               "suivant. Autrement dit : la semaine de fêtes n'est pas le problème, c'est le mois de janvier "
               "sans séance qui l'est.\n\n"
               "Trois choses à faire, et une à ne pas faire. Garde deux séances par semaine, même courtes : les "
               "séances flash de l'application sont faites pour ça. Garde tes protéines et tes légumes aux repas "
               "normaux, sans rien changer aux repas de fête. Marche, surtout les jours de grande table. Et ne "
               "compense pas : sauter le repas suivant ou doubler le cardio ne récupère rien et dérègle la suite. Deux "
               "jours après un repas de fête, la balance mesure encore surtout de l'eau et de la digestion, pas du "
               "gras."),
     "refs": ["Yanovski JA, Yanovski SZ, Sovik KN, Nguyen TT, O'Neil PM, Sebring NG. A prospective "
              "study of holiday weight gain. N Engl J Med. 2000;342(12):861-867."]},
    {"id": "reprise-apres-fetes", "semaine": "2026-12-28",
     "titre": "Reprise de janvier : tu n'as pas tout perdu",
     "texte": ("Deux ou trois semaines sans vraie séance, et l'impression de repartir de zéro. C'est surtout une "
               "impression : ce que tu as construit revient vite.\n\n"
               "Ce que montre la science : 14 jeunes hommes ont fait du développé couché pendant six mois. La moitié "
               "s'est entraînée sans arrêt. L'autre moitié a alterné six semaines d'entraînement et trois semaines "
               "d'arrêt complet. Au bout du compte, les gains de muscle et de force étaient comparables : après "
               "chaque pause, le groupe qui s'était arrêté progressait plus vite. C'est une petite étude, sur un "
               "seul exercice, mais elle dit l'essentiel : une pause courte n'efface pas ton travail.\n\n"
               "Pour ta reprise : la première semaine, garde tes exercices habituels et arrête chaque série avec 2 à "
               "3 répétitions en réserve. La deuxième, reviens vers tes charges d'avant si tout va bien. Côté course "
               "et sauts, remonte le volume petit à petit. Et pas de séance de rattrapage : une semaine normale vaut mieux que trois séances en "
               "deux jours. Une douleur qui ne passe pas se montre à un médecin ou à un kiné."),
     "refs": ["Ogasawara R, Yasuda T, Ishii N, Abe T. Comparison of muscle hypertrophy following 6-month of "
              "continuous and periodic strength training. Eur J Appl Physiol. 2013;113(4):975-985."]},
]
for _a in ARTICLES:
    assert _a.get("id") and _a.get("semaine") and _a.get("titre") and _a.get("texte") and _a.get("refs"), _a.get("id")
ARTICLES_CONTENT = {"ARTICLES": ARTICLES}
