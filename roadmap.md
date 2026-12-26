# Roadmap
- [x] Académie : quatre jeux avec les photos personnelles intégrés aux cinq questions ; un ou deux tirages selon les photos disponibles, chapitres et anciennes tentatives préservés, révisions sans XP.
- [x] Académie : introduction indépendante, lecteur adulte Faunex et minuteur serveur (20 s, audio 30 s) ; expiration réelle et retour au parcours vérifiés connecté. Tentatives de contrôle retirées.
- [x] Académie : validation de publication Zoom testée en PostgreSQL isolé ; quatre jeux, bilan et FR/EN vérifiés avec données simulées à 393×815 et 1280×1800, aucune erreur navigateur. Tests ciblés passent ; stores natifs et publication réelle d’un parcours non testés.
- [x] Retour aux trois onglets Captures / Bestiaire / Collections et aux onglets Fil / Découvrir (concours) ; Classements avec Ligue en premier conservé. Navigation, recherche, filtres et lien concours vérifiés connecté sur ordinateur et téléphone ; 16 tests passent, aucune erreur navigateur. Vote/envoi réels et appareil natif non testés.
- [x] Collections : Toutes / En cours / Terminées ; En cours inclut les collections débloquées à zéro capture, changement de filtre maintenu dans Collections. 21 tests passent, trois tailles vérifiées connecté (1280×1800, 393×815, 360×640) et douze changements répétés sans retour vers Captures. Téléphone natif non testé.
- [x] Bestiaire : premier lot transversal appliqué — six doublons fusionnés (neuf photos), deux noms français et trois anglais corrigés ; 93 photos et progression de 86 explorateurs relues sans changement, recherches Hamster/Stourne/Alano vérifiées connecté, six tests passants. Autres identités ambiguës conservées pour revue ; bilan dans scripts/catalogue/bestiary-audit-2026-12-11.md.
- [x] Localisation avant modération : lieu prérempli et modifiable pour nouvelles photos et corrections ; lieu inchangé conservé, coordonnées obsolètes retirées. Deux envois réels relus dans la modération sur compte test, 32 tests passants, aucune analyse IA payante ; appareil iOS natif non testé.
- [x] Photo de profil : recadrage circulaire gratuit avant import depuis le profil et les paramètres, déplacement/zoom et JPEG carré ; enregistrement réel et persistance après rechargement vérifiés sur compte test, annulation et affichage mobile/ordinateur vérifiés, 10 tests passants. Appareil iOS natif non testé.
- [x] Recherche collections d’explorateurs et index espèces : accents, casse, apostrophes et tirets normalisés, noms FR/EN et scientifiques conservés ; 8 tests passent, « ane » et ouverture de la vraie photo de Saf vérifiés connecté sur téléphone, « Guepe commune » trouve Guêpe commune dans l’index, aucune erreur navigateur.
- [x] Navigation : préchargement tactile/de fond, cache Explorateurs/Défis et profil/notifications/quota partagés, premiers chargements discrets ; 34 tests passent. Retours connecté vérifiés à 835×813 et 394×852 : aucun rechargement du fil/abonnements/quêtes/Académie, aucune erreur ni débordement ; vérifications Premium et revalidation Mon Faunex restent actives. App native non testée.
- [x] Premium : pause réelle 1 h après la 200ᵉ analyse quotidienne, reprise jusqu’à 400, blocage jusqu’au lendemain ; seuils masqués, gratuit 4/jour. 30 tests passent ; pause, reprise et blocage relus connecté, refus serveur vérifiés sans appel IA, lignes fictives retirées.
- [x] Message de protection Premium FR/EN sans chiffre, symbole infini conservé ; plafond actuel inchangé.
- [x] Valentin confirme 200 analyses par jour : pas de reprise garantie après une heure, message de pause sans chiffre ni délai.
- [x] Identification hivernale : Gemini 3.8 Flash dès la première passe pour tous, cache/quota et textes Lite inchangés ; 17 tests passants, analyse réelle du Koala affichée à 99 %, modèle confirmé dans les journaux, aucune capture ajoutée ; build OK.
- [x] Mouches : lot corrigé, sept fiches génériques retirées, 291 photos sauvegardées/reclassées, XP/niveau de 281 explorateurs inchangés ; intégrité relue, deux Calliphora distincts conservés, 20 tests passants.
- [ ] Mouches : Moucheron, Bibio et autres familles attendent une identification diagnostique ou un choix cohérent de référence ; les choix précédents Musca pour Nematocera et Bibio→Bibio marci ne sont pas justifiés. Audit corrigé documenté dans scripts/catalogue/flies-cleanup-2026-11-27.md.
- [x] Deuxième passe Fourmi : 14 photos examinées, six prévisualisations sans application ; aucune espèce confirmée donc zéro reclassement. Ancienne proposition Messor barbarus non confirmée ; Camponotus micans historique non confirmé et sans fiche existante. Captures, photos, XP/niveau et compteurs relus inchangés sur les six essais ; 22 tests passent. Revue individuelle documentée dans scripts/catalogue/ant-audit-2026-11-27.md.
- [x] Reclassement, première vague Fourmi/Araignée/Mouche : nouvelles validations génériques protégées, anciennes photos conservées ; une photo déjà identifiée Formica rufa rejoint sa fiche exacte via sauvegarde individuelle, XP/niveau et toutes les photos inchangés, fiche relue dans l’interface connectée. 42 tests passent.
- [ ] Suite du reclassement générique — 523 photos Fourmi/Fourmi ailée restent en place : 14 examinées lors de la deuxième passe, aucune espèce confirmée ; les autres attendent leur revue individuelle. Les cas documentés sont bloqués par des caractères diagnostiques insuffisants, jamais réattribués par défaut. Autres groupes non réanalysés en masse.
- [x] Stades de développement : 8 fiches renommées vers leur espèce, libellé Mi corrigé sans fusion avec Acronicta ; 87 photos et progression de 83 explorateurs inchangées, cas indéterminés conservés. Trois tests et quatre recherches connectées vérifiés, aucune erreur navigateur.
- [x] Photos répétées : 0 XP, compteurs des classements par espèces uniques à la première capture approuvée ; 11 tests passants, test réel annulé sans gain ni changement de compteur, affichage connecté vérifié (141 espèces ; 51 photos d’un autre compte = 50 espèces), aucune erreur navigateur. Règles serveur immédiates ; anciennes animations +15 XP corrigées à la prochaine version des stores.
- [x] Parrainage retiré des interfaces, paiements, webhooks, RPC et tests ; historique conservé, droits Premium archivés inchangés, 14 tests passants et pages Premium/Famille vérifiées connecté sur téléphone.
- [x] Sécurité : profils privés visibles uniquement par le titulaire, les abonnés acceptés et l’équipe dans captures, jalons et classements ; follows publics/privés et commentaires avec mentions vérifiés en transaction annulée.
- [x] Sécurité : preuves IA obligatoires pour les nouveaux XP de captures, XP follows/amis idempotents, 4 emplacements gratuits partagés entre zones et collections, Premium et collections personnalisées vérifiés ; XP et données existants conservés.
- [x] Sécurité : cinq expéditeurs push limités aux services officiels, jetons natifs privés et non transférables, génération collector réservée au serveur ; appels anonymes refusés. Invitations Famille conservées avec 5 envois/jour et cooldown destinataire, parcours d’acceptation vérifié.
- [x] Sécurité : 12 alertes corrigées et closes, lectures publiques voulues classées ; deux alertes d’invitation Famille laissées actives car elles décrivent la fonctionnalité elle-même. 36 tests ciblés puis 54 tests série passent, build OK ; scan rapide sans nouvelle exposition privée.
- [x] Actions sur la photo sélectionnée : boutons individuels, cibles figées pour correction/recadrage, aperçu de confirmation, cache de recadrage et remplacement par la dernière photo restante ; 15 tests passants, aucune capture réelle modifiée.
- [ ] Vérification connectée des trois actions sur une espèce à plusieurs photos — bloquée par la saturation des connexions du service.
- [x] Navigation gauche/droite entre les fiches de Mes captures, ordre et filtres conservés ; glissement tactile, flèches et limite vérifiés connecté, 9 tests passants.
- [x] Rangement : attente de défilement virtuel retirée de Mes captures ; panne reproduite puis un vol et un atterrissage vérifiés connecté avec une photo existante, sans analyse ni écriture ; 5 tests passants. Nouvelle capture réelle et appareil natif non testés.
- [x] Boosters : lettrages vectoriels par thème intégrés à l’illustration (relief, motifs, couleurs, typographies), rotation 3D et reflet selon le défilement ; douze titres FR/EN vérifiés sans dépassement, ouverture connectée sur téléphone/ordinateur, réduction des animations respectée. Neuf tests de déblocage passants.
- [x] Boosters : douze illustrations animées modernes, six nouvelles expéditions de huit espèces aux niveaux 12/16/20/25/30/40 ; noms vérifiés, neuf tests de déblocage passants, douze images et ouverture du Jardin vérifiées connecté sur téléphone/ordinateur. Effets des sachets et progression existante conservés.
- [x] Filtre « Localisation » dans Mon Faunex : lignes avec/sans localisation (coordonnées GPS ou lieu saisi), compteurs, badge d'actifs et réinitialisation ; 6 tests passants, build OK, aperçu connecté 394×852 vérifié (141 → 2 captures sans position).
- [x] Résultat en doublon : défilement borné au viewport et espace calculé selon le pied fixe ; deux photos entièrement visibles, défilement manuel vérifié en aperçu connecté 394×852 avec identification simulée, sans remplacement ; 5 tests passants, build OK. Téléphone natif non testé.
- [x] Paons : quatre variantes collectables, binôme partagé protégé du renommage et des doublons scientifiques ; « Paon » fusionné sans perdre les 3 photos/XP ; 46 tests passants, fonctions déployées, quatre fiches visibles et photo blanche reconnue « Paon blanc » (98 %, cache relu) connecté. Reconnaissance de nouvelles photos nigripenne/panaché non vérifiée.
- [ ] Soumission du Criquet des clairières : couple exact accepté par le contrôle connecté ; erreur réelle non identifiée, attente du pseudo et de la saisie exacte pour reproduire le refus sans modifier les règles.
- [x] Auto-modération : proposition canonique vérifiée sur photo, reprise versionnée des demandes actuelles et futures sans boucle ; 98 demandes réexaminées, 16 approuvées et relues connecté, aucun refus automatique pendant la passe ; 36 tests passants. Restent 85 demandes humaines et 5 corrections, aucune demande éligible non examinée ; nouvelles soumissions arrivées pendant le traitement.
- [x] Conflits d’identité : une reprise photo en identification, erreurs métier distinctes des pannes, reprise de modération indépendante des retries DB ; 36 tests passants, fonctions déployées, refus de confirmation contradictoire vérifié connecté sans écriture. Identification complète d’une photo conflictuelle non reproduite.
- [x] Appliquer le nom forcé avant les contrôles de race et distinguer le refus d’un nom générique de l’incertitude visuelle : 13 tests passants, fonction déployée et aperçu « Poule Marans » ouvert sur la capture concernée sans approbation.
- [x] Retirer « Poule et coq domestiques » et ses deux variantes : 3 fiches supprimées, 4 photos conservées en modération humaine ; identification et garde serveur exigent une race précise pour les nouvelles validations, 21 tests passants, fonctions déployées.

- [x] Modération : observations complémentaires FR/EN, transmises à l’IA sans remplacer les descriptions partagées ; 11 tests passants, saisie et transmission sur le coq vérifiées, réponse doublon conservée sans approbation.

- [x] Prévisualisation IA : reprise unique des contradictions, contrôles conservés ; 19 tests passants et aperçu IA connecté vérifié sans approbation. Reprise sur contradiction réelle non observée pendant cet essai.

- [x] Identification : erreur Lite reproduite sur la photo ; Flash reste incertain, alternative Luna mitigée sur trois autres photos, donc pas de remplacement global. Vérification obligatoire des prédictions de punaise de lit, morphologie prioritaire, mode avancé de modération respecté ; 21 tests passants, fonctions déployées. Économie globale et parcours connecté non mesurés.

- [x] Délai excessif des renommages corrigé : résolution exacte rapide ; Conocéphale des roseaux et ses 9 captures synchronisés, signalement toujours ouvert pour validation.

- [x] Fiches signalées : corrections successives et fusion sans clôture automatique, bouton Valider séparé ; suppression confirmée immédiate. 11 tests et deux corrections puis validation vérifiées connecté sur une fiche temporaire, nettoyée ensuite.

- [x] Rapprochement strict des espèces à la création et en modération : fautes, synonymes, conflits scientifiques, races et validation automatique prudente ; 25 tests passants et contrôle connecté.

- [x] Fiches signalées : cinq actions demandées, renommages et fusion vérifiés dans la modération connectée sur fiches temporaires puis nettoyées ; 8 tests passants. Fusion refusée si un explorateur possède déjà les deux fiches afin de conserver toutes les photos.

- [x] Fiches signalées : aperçu des données, suppression du Bestiaire confirmée, traiter/ignorer et erreurs ; ouverture et annulation vérifiées connecté, 8 tests passants, aucune fiche réelle supprimée.

- [x] Suppression directe des fiches du Bestiaire par administrateur/modérateur : confirmation, contrôle serveur, photos personnelles préservées ; suppression d’une fiche temporaire vérifiée dans l’aperçu connecté.

- [x] Passe performances : lectures simultanées Premium/badges regroupées, lecture facturation/droits parallélisée, réponses ancien compte ignorées, ProfileButton accepte sa ref ; 147 tests passants (21 intégrations ignorées), pages principales et navigation connectée vérifiées sans plantage. Aucun changement de design/règles ; validation native iPhone/Android non disponible ici. Cloud : mémoire 86 %, connexions 50/60, capacité supplémentaire signalée sans redimensionnement.

- [x] Prévenir chaque gagnant de la Capture de la semaine par e-mail et push : clôture horaire, envoi déclenché par victoire, canaux indépendants, anti-doublon ; 12 tests passants et e-mail réel confirmé sur le compte test. Réception push non vérifiée : aucun appareil enregistré sur ce compte.

- [x] Classification traduite et intégrée au bloc d’informations ; tailles/poids vérifiés sur le Lion, tests et affichage téléphone/ordinateur validés. Bengal : absence de mensurations propres à la race confirmée, pas de valeurs génériques de chat substituées.

- [x] Fiches : classification (embranchement, classe, ordre, famille), mensurations sourcées avec moyennes/fourchettes distinctes et données inconnues explicites ; cache partagé, traductions FR/EN, 5 tests et fiche Lion vérifiée connecté sur ordinateur/téléphone.

- [x] Orthoptères : comparer les 119 fiches du fichier et présenter le nettoyage complet à valider.
- [x] Orthoptères : appliquer 49 renommages vérifiés, corriger le nom scientifique du Criquet des adrets et synchroniser les collections sans perdre les captures.
- [ ] Orthoptères : terminer les fusions, ajouts et réattributions incertaines — attente de validation des identités, dont les conflits Miramelle des moraines et Truxale méditerranéenne.

- [x] Étendre réellement le relief d’Apprendre aux boutons, onglets et chips sur les pages principales, puis vérifier les interactions.

- [x] Harmoniser toutes les illustrations par défaut des collections avec le style 3D ludique du calendrier, préserver les photos personnelles et vérifier l’affichage.

- [x] Harmoniser boutons et contrôles avec le relief d’Apprendre, sans toucher aux cartes, raretés ni boosters ; vérifier les interactions.

- [x] Mentions @ dans les commentaires : saisie, notification sécurisée et vérification.

- [x] Vitrine de profil : collections personnalisées épinglées en ronds (style stories) en haut du profil, visibles par tous
- [x] Calendrier de l’Avent : proposer et faire valider les 24 défis et récompenses.
- [x] Calendrier de l’Avent : gestion admin, cases quotidiennes et validation sécurisée des récompenses.

- [x] Éclats phase 1 : portefeuille privé, registre immuable, solde et historique bilingues.
- [x] Nouvelle règle : supprimer les gains connexion, activité, capture et découverte, y compris pour les anciens clients ; réserver les gains aux leçons de la future phase Apprendre.
- [x] Apprendre : valider le plan du parcours interactif et sa place dans la navigation avant implémentation.
- [x] Apprendre : parcours, exercices, administration et premier contenu bilingue.
- [x] Apprendre : tests des récompenses, quotas et parcours connecté sur téléphone et ordinateur.
- [x] Apprendre : parcours illustré, chemin sinueux et étapes en relief inspirés de Duolingo et Chess.com.

- [x] Intégrer le package holographique fourni aux cartes primées : texture PNG originale extraite de la simulation, styles repris, anciens effets retirés ; cochon vérifié en fiche et plein écran, comparaison visuelle à l’aperçu et tests de transitions passants.
- [x] *Cicada orni* renommé « Cigale de l'orne » : 68 captures et 67 explorateurs regroupés, 85 lignes archivées, fiches et redirections « Cigale »/« Cigale grise » conservées ; recherche Bestiaire tolérante aux apostrophes droite et typographique (3 tests, 259 tests passants, build OK).

- [x] Abeilles et bourdons : 21 fiches de groupe supprimées ; 40 photos rangées dans leur espèce, 210 renvoyées en modération humaine ; identification, modération et base refusent désormais les noms de groupe d'abeilles (4 tests passants, fonctions déployées).
- [ ] Autres groupes du Bestiaire : même règle « espèces uniquement », à faire plus tard à la demande de Valentin.
- [x] File de modération (207) traitée : 4 photos validées ; abeilles en mode mixte, 172 rangées sous l'espèce la plus probable, 31 refusées (inexploitables ou doublons).

## Nettoyage des fiches génériques (2026-11-27)
- Fait : 2 932 photos de 10 fiches (Fourmi, Fourmi ailée, Araignée, Araignée commune, Mouche, Mouche commune, Araignée sauteuse, Moustique, Araignée-loup, Criquet) déplacées vers l'espèce de référence ; fiches supprimées. Lot `generic-reference-2026-11-27`.
- À faire : ~1 074 autres fiches génériques (~9 300 photos : Mouche papillon, Noctuelle, Charançon, Coléoptère…), par lots.

## Nettoyage des fiches génériques (2026-12-07)
- [x] « Mouette » supprimée : plus aucune photo (les 5 validées étaient déjà parties vers Mouette rieuse), 26 événements d'apprentissage détachés, 1 groupe de récompenses, 1 fiche de mensurations et 1 fiche descriptive archivés puis retirés. Lot `mouette-generic-2026-12-07`.
- [x] « Goéland sp » supprimée : 28 photos rangées dans Goéland argenté (377 → 405), XP et niveaux de 22 explorateurs inchangés, 128 événements d'apprentissage détachés, 1 groupe de récompenses, 1 fiche de mensurations et 1 fiche descriptive archivés puis retirés. Lots `goeland-sp-2026-12-07` et `goeland-sp-tile-2026-12-07`.
- [ ] 158 fiches « sp. » avec photos restent à traiter (Gerris 111, Altise 30, Chiracanthe 15, Esturgeon 13…) : en attente du feu vert et de l'ordre de Valentin.

## Récap 2026 — signature Faunex
- [x] Carte d’entrée harmonisée avec les stories : mascotte boussole, rayons vert forêt/citron, année en décor et bouton lecture ; carte et ouverture/fermeture vérifiées connecté à 360×780, 411×776 et 1280×1800, douze tests passants, build OK.
- [x] Essai musique option B : piste festive instrumentale originale en boucle (29 s), contrôles inchangés ; lecture réelle, mute, pause au partage et arrêt à la fermeture vérifiés connecté sur téléphone et ordinateur, cinq tests passants, build OK. Appareil natif non testé.
- [x] Musique folk acoustique originale en boucle, bouton mute mémorisé, pause au partage/maintien/arrière-plan et arrêt à la fermeture ; lecture réelle et contrôles vérifiés connecté à 411×776 et 1280×1800, 12 tests passants, aucune erreur. Appareil natif non testé ; images partagées inchangées, sans audio.
- [x] Slide « Éclaireur de la faune » : trois découvertes illustrées, rangs expliqués et contexte communauté ; compte connecté vérifié à 411×776 et 1280×1800, deux posters enregistrés, sept tests passants, aucune erreur ; rangs serveur inchangés.
- [x] Ajustements demandés : compteur sans déplacement mesuré, textes épurés, cartes 4:5 et cadre dans le rotateur, défilé insensible aux mouvements du téléphone, niveau 24 relu au bilan ; neuf stories vérifiées connecté à 411×776 et 1280×1800, quatre images partagées téléchargées en 1080×1920, sept tests passants et aucune erreur. Appareil natif et envoi vers un réseau externe non testés.
- [x] Mascottes animées, révélation des cartes et cadres de rareté, pastilles officielles et distinctions pionnières intégrées aux stories et aux posters, sans nouveaux gains ni slide balades.
- [x] Neuf stories vérifiées connecté à 411×776 et 1280×1800 sans débordement ni erreur ; cinq posters réellement téléchargés en 1080×1920, pause/reprise après partage vérifiée, cinq tests passants, build OK. Partage vers une application externe et appareil natif non testés.

## Grand ménage du Bestiaire (2026-12-11)
- [x] Lot test : 654 photos analysées, 181 rangées dans leur espèce ; deux identifications sans fiche et les photos incertaines conservées sur choix du propriétaire, aucune envoyée en modération.
- [x] Doublons : dix fusions strictes, 38 formes d'aquarium puis dix formes résiduelles traitées avec accord ; races et variantes explicitement conservées non fusionnées.
- [x] Deuxième lot : 652 photos analysées individuellement ; 81 rangées dans 25 fiches existantes, photos et progression de 81 explorateurs inchangées ; 20 tests passent et Stéatode noble vérifiée dans le Bestiaire connecté. Bilan dans scripts/catalogue/bestiary-lot2-2026-12-11.md.
- [ ] Quatre espèces du deuxième lot sans fiche : Jekelius intermedius, Cryptorhynchus lapathi, Scarabaeus laticollis, Rhacocleis germanica — ajout en attente de vérification des identités et raretés GBIF/UICN.
- [ ] 567 autres photos du deuxième lot restent en place, dont deux erreurs d'analyse ; blocage : identité insuffisante, jamais de référence par défaut.
- [ ] Reste des fiches familles/genres : autres photos non examinées ; poursuivre par lots après bilan au propriétaire.

- [x] Abeille noire : fiche conservée, fiche canarienne regroupée selon le choix du propriétaire ; une photo transférée, quatre photos conservées, XP/niveaux inchangés et redirection relus en base. Taxons distincts conservés ; interface non vérifiée.

- [x] Révélation : anecdote existante FR/EN dans une bulle du renard après le retournement ; huit tests passants, affichage simulé sur ordinateur et téléphone (390×844, 360×640), texte long défilable et actions/fermeture accessibles. Nouvelle identification réelle et téléphone natif non testés.

## Boosters grand public (2026-12-17)
- [x] « Safari de Canapé » (niveau 6) et « Aventurier du Bitume » (niveau 8) ajoutés avec illustration ; paliers suivants décalés (10, 12, 14, 17, 21, 25, 30, 35). Ordre, compteurs x/6, +220 XP et sceaux vérifiés connecté à 411×776.

- [x] Bestiaire 22 décembre : six doublons de races fusionnés, 29 photos transférées ; 243 photos relues sans altération, sources retirées. Progression des 225 explorateurs vérifiée dans la transaction ; relecture ultérieure : un profil +75 XP (cause non vérifiée), aucun niveau changé. Aucune IA payante, interface non testée.

- [x] Modération : localisation optionnelle, choix sauvage/captivité conservé sur demandes et corrections, contexte affiché à l’équipe et transmis aux deux fonctions de contrôle. 17 tests passants, nouveau formulaire mobile et correction existante vérifiés sans envoi réel ni analyse payante. Fonctions déployées, anciennes captures sans contexte préservées ; téléphone natif et réponse réelle de l’IA non testés.

- [x] Fiche espèce : anecdote remontée, sections simples, classification visible en grille et mini-carte mondiale GBIF réelle. Vérifiée connecté à 411×776 et 1280×1800, libellés FR/EN et ouverture/annulation lieu et note ; 22 tests passants. Classification et traduction simulées pendant le contrôle, aucun téléphone natif testé.

- [x] Carnet de terrain : mascotte boussole, contours topographiques décoratifs, courbe mensuelle avec chiffres accessibles, rose de biodiversité, photo remarquable et balises des lieux ; compte réel vérifié à 411×776 et 1280×1800, FR/EN et états gratuit/vide/erreur simulés à 360×780, mascotte figée en animations réduites, cinq tests passants. Accès Premium et calculs inchangés ; téléphone natif non testé.
