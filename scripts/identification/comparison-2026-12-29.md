# Comparaison des modèles d'identification — 29 décembre 2026

## Conclusion

Aucun des quatre nouveaux candidats testés ne remplace avantageusement le compromis actuel Flash Lite + Flash. Flash est le meilleur en accord avec les références de ce banc, mais plus lent et plus coûteux. Les candidats les plus prudents renvoient beaucoup plus de groupes ou d'inconnus et solliciteraient bien plus souvent la seconde lecture. Aucun modèle ni aucune fonction de l'app n'a été modifié.

## Résultats

240 photos identiques pour tous les modèles, dont 140 précédemment corrigées et 100 acceptées par les explorateurs. Temps = réponse complète du modèle, mesurée par le comparateur, pas une identification de bout en bout dans l'app. Coût = estimation par usage et catalogue Gateway, cache inclus ; pas une facture.

| Modèle | Références retrouvées parmi les 140 corrigées | Références retrouvées parmi les 100 acceptées | Accord total / 240 | Médiane | P90 | Coût par réponse vs Flash Lite |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gemini 3.1 Flash Lite | 18 | 79 | 97 | 1,559 s | 1,771 s | 1× |
| Gemini 3.8 Flash | 55 | 70 | 125 | 4,384 s | 9,279 s | 3,56× |
| Gemini 4 Hydrogen | 38 | 64 | 102 | 5,560 s | 8,061 s | 8,49× |
| Claude Haiku 5.5 | 9 | 53 | 62 | 1,359 s | 1,539 s | 0,23× |
| GPT-6.1 Terra | 21 | 40 | 61 | 2,394 s | 3,463 s | 1,54× |
| GPT-6 Luna | 9 | 39 | 48 | 2,612 s | 3,275 s | 0,13× |

Luna : 239 réponses complètes et un échec de flux sur une photo du groupe corrigé ; échec conservé, sans nouvelle facturation par relance automatique. Les autres modèles ont 240 réponses complètes. L'accord / 240 traite cet échec comme une absence d'identification. Les temps et coûts moyens portent sur les réponses complètes.

Flash gagne 54 références que Flash Lite ne retrouvait pas, mais en perd 26 : gain net de 28, pas un remplacement sans régression. Hydrogen gagne 32 et en perd 27 : +5 pour un coût 8,49 fois supérieur. Haiku gagne 6 et en perd 41, Terra gagne 15 et en perd 51, Luna gagne 7 et en perd 56 sur les 239 photos comparables.

## Prudence et secondes lectures

| Modèle | Réponses génériques / inconnues | Erreurs avec confiance ≥ 85 | Réponses avec confiance ≥ 85 | Demandes potentielles de seconde lecture |
| --- | ---: | ---: | ---: | ---: |
| Flash Lite | 34 | 105 | 195 | 37 / 240 |
| Flash | 30 | 65 | 177 | 35 / 240 |
| Hydrogen | 106 | 28 | 111 | 106 / 240 |
| Haiku | 121 | 12 | 47 | 154 / 240 |
| Terra | 164 | 14 | 64 | 165 / 240 |
| Luna | 135 | 43 | 84 | 128 / 239 |

La prudence n'est pas une erreur : les groupes et inconnus sont moins risqués qu'une espèce inventée. Mais ils ne remplissent pas l'objectif d'une identification précise immédiate. Remplacer Flash Lite par Haiku ou Terra pourrait donc multiplier les secondes lectures et effacer le gain de vitesse apparent.

La dernière colonne applique uniquement le prédicat existant `deepPassFollows` aux réponses enregistrées : aucune nouvelle génération. Elle ne simule ni recadrage, ni vérification de catalogue, ni contraintes de temps, ni comptes dérogatoires.

## Limites

- Le précédent banc temporaire n'avait pas été conservé. Ce banc est **reconstitué** à partir des captures approuvées et événements antérieurs au 29 décembre 2026 à 11:00 UTC, avec le même principe de sélection (140 corrections / 100 acceptations, ordre MD5). Il ne garantit pas les mêmes 240 identifiants que le précédent. Les deux modèles actuels ont donc été relancés comme contrôles.
- Les noms de référence sont ceux enregistrés dans les captures approuvées, pas 240 identités revérifiées par un expert. Les corrections et les acceptations peuvent toutes deux contenir des erreurs. Le résultat est un **accord avec les références**, pas une mesure de précision globale de Faunex.
- La sélection surreprésente volontairement les erreurs et exclut plusieurs espèces domestiques. Ne pas extrapoler le pourcentage d'accord au trafic normal.
- Même prompt combiné du précédent banc (FAST_PROMPT + DEEP_ANNEX + règles partagées), même schéma d'identification, même image JPEG 62, maximum 1024 px. Ce n'est pas le prompt court seul de la première passe en production, ni une comparaison de tout le parcours d'identification.
- Gemini : temperature 0 / reasoning low ; OpenAI : Responses / reasoning low ; Claude : Messages / thinking disabled, budget obligatoire 2048 tokens. Ces configurations sont identifiées précisément ; elles ne prouvent pas un classement universel des modèles.
- Le score privilégie le binôme scientifique : un même nom commun ne compense plus deux binômes distincts. Les anciens scores permissifs sont aussi conservés (`legacy_matched`) mais ne servent pas à conclure. Les synonymes scientifiques non résolus, les races et les sous-espèces limitent encore la notation.
- La confiance déclarée n'est pas une probabilité calibrée. Le seuil 85 sert ici à décrire les erreurs sûres, pas à changer les règles de l'app.
- Coût estimé des 1440 tentatives : 15,9008 crédits pour les 1439 réponses disposant d'usage. Le coût éventuel de l'échec sans usage n'est pas inclus. Le cache et les tarifs peuvent changer ; les journaux de facturation restent la référence.

## Conservation et contrôles

Les résultats bruts par modèle, usages, métadonnées (prompt/schema/SDK), catalogue tarifaire, comparaisons par photo et manifeste de références avec empreintes d'image sont sous `results-2026-12-29/`. Aucune photo, URL source, localisation, coordonnée ou identité d'explorateur n'y est copiée.

Le comparateur et la mesure du routage sont vérifiés avec leur configuration TypeScript dédiée ; les sept tests de score et de tarification passent. Aucune vérification sur téléphone : aucune modification de l'app ni déploiement de fonction n'a été effectué. Un changement de modèle éventuel nécessiterait d'abord une validation sur références revérifiées et sur le vrai parcours de première passe.
