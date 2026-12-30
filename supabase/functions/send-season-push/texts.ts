/** Copie des titres et textes du Journal des saisons (seasons.json des traductions de l app), gardée identique par src/test/seasonPush.test.ts. */
export const SEASON_TEXTS: Record<'fr' | 'en', Record<'moments' | 'world', { title: string; body: string }[]>> = {
  "fr": {
    "moments": [
      {
        "title": "La chouette hulotte donne de la voix",
        "body": "En plein hiver, les couples de hulottes défendent leur territoire avant la ponte. Le « hou-hou » tremblé du mâle et le « kiwitt » de la femelle se répondent dans la nuit."
      },
      {
        "title": "Les renards se cherchent dans la nuit",
        "body": "C'est la saison des amours du renard roux. Mâles et femelles s'appellent par des glapissements rauques et des cris aigus qui surprennent toujours la première fois."
      },
      {
        "title": "Les premières reines de bourdon sortent",
        "body": "Au premier redoux, les reines de bourdon terrestre quittent leur abri d'hiver. Seules survivantes de la colonie de l'an dernier, elles cherchent du nectar puis un trou où fonder la suivante."
      },
      {
        "title": "Les pics tambourinent dans les bois",
        "body": "Le pic épeiche ne chante pas : il frappe un tronc sec à toute vitesse pour marquer son territoire. Chaque roulement dure moins d'une seconde et porte à plusieurs centaines de mètres."
      },
      {
        "title": "Les crapauds rejoignent leurs mares",
        "body": "Dès les premières nuits douces et pluvieuses, les crapauds communs quittent la forêt par centaines pour retourner pondre dans la mare où ils sont nés, parfois à plus d'un kilomètre."
      },
      {
        "title": "Les hirondelles reviennent d'Afrique",
        "body": "Les premières hirondelles rustiques arrivent après un voyage de plusieurs milliers de kilomètres au-dessus du Sahara. Elles retrouvent souvent le même nid que l'année précédente."
      },
      {
        "title": "Le coucou chante dans les campagnes",
        "body": "De retour d'Afrique tropicale, le mâle répète ses deux notes pendant des heures. La femelle, elle, repère les nids d'autres oiseaux pour y déposer ses œufs."
      },
      {
        "title": "Le rossignol chante même la nuit",
        "body": "Tout juste arrivé, le rossignol philomèle chante de jour comme de nuit pour attirer une femelle. Son répertoire compte plus d'une centaine de phrases différentes."
      },
      {
        "title": "Les martinets noirs arrivent d'Afrique",
        "body": "Ils reviennent presque à date fixe pour trois petits mois. Le martinet mange, boit et dort en vol : il ne se pose pratiquement que pour nicher."
      },
      {
        "title": "Les faons naissent dans les hautes herbes",
        "body": "Les chevrettes mettent bas en ce moment. Le faon reste couché seul, immobile et presque sans odeur, pendant que sa mère se nourrit à proximité."
      },
      {
        "title": "Les lucanes cerfs-volants prennent leur envol",
        "body": "Après plusieurs années passées sous forme de larve dans le bois mort, le plus grand coléoptère d'Europe ne vit que quelques semaines à l'air libre. Les mâles volent lourdement à la recherche des femelles."
      },
      {
        "title": "Les vers luisants s'allument",
        "body": "Le ver luisant est un coléoptère. La femelle, sans ailes, grimpe sur une herbe et allume le bout de son abdomen d'une lumière verte pour attirer les mâles qui volent."
      },
      {
        "title": "Les libellules règnent sur les étangs",
        "body": "C'est le plein de la saison des libellules. Les mâles patrouillent leur bout de rive, chassent les intrus et attrapent leurs proies en plein vol."
      },
      {
        "title": "La grande sauterelle verte chante le soir",
        "body": "Dès la fin d'après-midi, le mâle frotte ses ailes l'une contre l'autre et produit une longue stridulation qui dure une bonne partie de la nuit."
      },
      {
        "title": "Les martinets repartent déjà",
        "body": "À peine les jeunes envolés, les martinets noirs reprennent la route de l'Afrique. Du jour au lendemain, le ciel des villes redevient silencieux."
      },
      {
        "title": "Les mantes religieuses sont adultes",
        "body": "Les mantes atteignent leur taille adulte à la fin de l'été. Vertes ou brunes, elles attendent immobiles qu'un insecte passe à portée de leurs pattes ravisseuses."
      },
      {
        "title": "Les hirondelles se rassemblent sur les fils",
        "body": "Avant le grand départ, jeunes et adultes se regroupent par dizaines. Elles font le plein d'insectes avant de traverser la Méditerranée puis le Sahara."
      },
      {
        "title": "Le brame du cerf résonne en forêt",
        "body": "Pendant quelques semaines, les grands mâles brament pour rassembler les biches et tenir leurs rivaux à distance. Ils en oublient presque de manger."
      },
      {
        "title": "Les mantes pondent leurs oothèques",
        "body": "La femelle dépose ses œufs dans une mousse qui durcit à l'air : l'oothèque. Cette petite coque beige protégera une centaine d'œufs jusqu'au printemps."
      },
      {
        "title": "Les geais cachent des glands partout",
        "body": "Un geai des chênes peut enterrer plusieurs milliers de glands en un automne. Il en oublie une partie, et c'est ainsi qu'il plante des chênes sans le savoir."
      },
      {
        "title": "Les grues cendrées traversent le ciel",
        "body": "Venues du nord de l'Europe, les grues descendent vers l'Espagne par dizaines de milliers. Elles volent en grands V et leurs cris de trompette s'entendent de très loin."
      },
      {
        "title": "Les étourneaux dansent au crépuscule",
        "body": "Avant de rejoindre leur dortoir, les étourneaux forment des nuées de milliers d'oiseaux qui ondulent dans le ciel. Chacun suit ses voisins les plus proches, et tout le groupe tourne d'un seul mouvement."
      },
      {
        "title": "Les mésanges font la tournée des jardins",
        "body": "En hiver, mésanges bleues, charbonnières et à longue queue circulent en bandes mêlées. À plusieurs, elles trouvent plus vite la nourriture et repèrent mieux les prédateurs."
      },
      {
        "title": "Le rouge-gorge chante en plein hiver",
        "body": "Quand presque tous les oiseaux se taisent, le rouge-gorge continue de chanter pour défendre son territoire. Mâles et femelles chantent, parfois de nuit sous les lampadaires."
      }
    ],
    "world": [
      {
        "title": "Les traces racontent la nuit",
        "body": "Au cœur de l'hiver, la boue, le givre et la neige gardent le passage des animaux nocturnes. Une piste bien lue dit qui est passé, dans quel sens et à quelle allure."
      },
      {
        "title": "Les chouettes et hiboux donnent de la voix",
        "body": "Beaucoup de rapaces nocturnes défendent leur territoire en fin d'hiver, bien avant les autres oiseaux. Par nuit calme, leurs appels portent très loin."
      },
      {
        "title": "Le chant des oiseaux reprend",
        "body": "Ce sont les jours qui rallongent, plus que la douceur, qui relancent le chant. Les oiseaux qui restent toute l'année sont les premiers à marquer leur territoire."
      },
      {
        "title": "Les premiers butineurs sortent",
        "body": "Aux premières journées douces, abeilles sauvages, mouches et papillons qui ont passé l'hiver à l'abri reprennent leur vol, à la recherche des toutes premières fleurs."
      },
      {
        "title": "Les grenouilles rejoignent l'eau",
        "body": "Avec les premières pluies douces, grenouilles et crapauds retournent pondre dans les mares et les fossés. Les mâles chantent pour attirer les femelles."
      },
      {
        "title": "Les oiseaux migrateurs sont de retour",
        "body": "Des millions d'oiseaux reviennent de leurs quartiers d'hiver pour nicher. Certains ont parcouru des milliers de kilomètres et retrouvent le même site que l'an dernier."
      },
      {
        "title": "Le concert de l'aube est à son maximum",
        "body": "Au printemps, les oiseaux chantent surtout dans l'heure qui entoure le lever du soleil : l'air est calme, le son porte mieux et il fait encore trop sombre pour chercher à manger."
      },
      {
        "title": "Les nids se construisent partout",
        "body": "Brindilles, mousse, boue, toiles d'araignée : chaque espèce a ses matériaux et sa technique. Un nid peut demander plus d'un millier d'allers-retours."
      },
      {
        "title": "Les papillons envahissent les prairies",
        "body": "Avec la chaleur et les fleurs, les papillons se multiplient. Beaucoup ne vivent adultes que quelques semaines, le temps de se reproduire."
      },
      {
        "title": "Les petits des mammifères naissent",
        "body": "La fin du printemps est la saison des naissances : la nourriture est abondante et les jeunes ont tout l'été pour grandir. Beaucoup restent cachés, seuls, pendant que la mère se nourrit."
      },
      {
        "title": "Les jeunes oiseaux quittent le nid",
        "body": "Les oisillons sortent souvent avant de savoir bien voler. Ils passent quelques jours au sol ou dans les buissons, encore nourris par leurs parents."
      },
      {
        "title": "Les nuits d'été s'animent",
        "body": "Dès le crépuscule, les chauves-souris sortent chasser. Une seule peut avaler plusieurs centaines d'insectes en une nuit, repérés à l'écho de ses cris."
      },
      {
        "title": "Les libellules règnent sur les étangs",
        "body": "C'est le plein de la saison des libellules. Les mâles patrouillent leur bout de rive, chassent les intrus et attrapent leurs proies en plein vol."
      },
      {
        "title": "Les insectes chanteurs prennent le relais",
        "body": "Quand les oiseaux se taisent, criquets, sauterelles, grillons et cigales occupent tout l'espace sonore. Chaque espèce a son rythme, comme une signature."
      },
      {
        "title": "Les lézards prennent le soleil",
        "body": "Les reptiles ont besoin de chaleur pour être actifs. Le matin, ils s'exposent sur une pierre ou un mur avant de partir chasser."
      },
      {
        "title": "Les araignées tissent leurs grandes toiles",
        "body": "En fin d'été, les araignées à toile ronde ont atteint leur taille adulte et leurs toiles sont les plus grandes de l'année. Beaucoup la refont chaque jour."
      },
      {
        "title": "Les oiseaux se rassemblent avant le départ",
        "body": "Avant de migrer, de nombreuses espèces se regroupent et se gavent d'insectes ou de fruits pour faire des réserves. Certaines doublent presque leur poids."
      },
      {
        "title": "Les migrateurs voyagent de nuit",
        "body": "La plupart des petits oiseaux migrent la nuit, à l'abri des prédateurs et dans un air plus calme. Ils s'orientent avec les étoiles et le champ magnétique terrestre."
      },
      {
        "title": "L'heure est aux provisions",
        "body": "Rongeurs et oiseaux cachent graines et fruits secs pour l'hiver. Une partie est oubliée, et c'est ainsi que beaucoup d'arbres sont plantés."
      },
      {
        "title": "La vie se cache sous les feuilles mortes",
        "body": "La litière de feuilles abrite cloportes, mille-pattes, limaces, carabes et araignées. Ce sont eux qui transforment les feuilles en sol."
      },
      {
        "title": "Les visiteurs d'hiver arrivent",
        "body": "Des oiseaux venus de régions plus froides viennent passer l'hiver là où la nourriture reste accessible. Les plans d'eau se remplissent de nouvelles espèces."
      },
      {
        "title": "Les dortoirs se remplissent au crépuscule",
        "body": "En saison froide, beaucoup d'oiseaux dorment ensemble, parfois par milliers. Ils se tiennent chaud et un groupe repère mieux le danger."
      },
      {
        "title": "Les petits oiseaux circulent en bandes",
        "body": "En hiver, plusieurs espèces se déplacent ensemble pour chercher à manger. À plusieurs, elles trouvent plus vite la nourriture et repèrent mieux les prédateurs."
      },
      {
        "title": "Beaucoup d'animaux passent l'hiver au ralenti",
        "body": "Chauves-souris, reptiles, amphibiens et de nombreux insectes ralentissent leur corps pour tenir sans manger. Leur cœur bat parfois quelques fois par minute seulement."
      }
    ]
  },
  "en": {
    "moments": [
      {
        "title": "Tawny owls are calling",
        "body": "In midwinter, tawny owl pairs defend their territory ahead of nesting. The male's wavering hoot and the female's sharp \"kee-wick\" answer each other through the night."
      },
      {
        "title": "Foxes are calling in the night",
        "body": "It is the red fox mating season. Males and females call to each other with hoarse barks and piercing screams that always startle the first time."
      },
      {
        "title": "The first bumblebee queens emerge",
        "body": "On the first mild days, buff-tailed bumblebee queens leave their winter shelter. Sole survivors of last year's colony, they look for nectar and then a hole to start the next one."
      },
      {
        "title": "Woodpeckers are drumming",
        "body": "The great spotted woodpecker does not sing: it hammers a dry trunk at full speed to mark its territory. Each roll lasts less than a second and carries several hundred metres."
      },
      {
        "title": "Toads head back to their ponds",
        "body": "On the first mild, rainy nights, common toads leave the woods in their hundreds to breed in the pond where they were born, sometimes more than a kilometre away."
      },
      {
        "title": "Swallows return from Africa",
        "body": "The first barn swallows arrive after a journey of several thousand kilometres across the Sahara. They often return to the very nest they used the year before."
      },
      {
        "title": "The cuckoo is calling",
        "body": "Back from tropical Africa, the male repeats his two notes for hours. The female, meanwhile, watches other birds' nests to lay her eggs in them."
      },
      {
        "title": "The nightingale sings even at night",
        "body": "Freshly arrived, the common nightingale sings day and night to attract a female. Its repertoire holds more than a hundred different phrases."
      },
      {
        "title": "Common swifts arrive from Africa",
        "body": "They come back almost to the day, for barely three months. A swift eats, drinks and sleeps on the wing: it hardly lands except to nest."
      },
      {
        "title": "Fawns are born in the tall grass",
        "body": "Roe deer are giving birth right now. The fawn lies alone, motionless and almost scentless, while its mother feeds nearby."
      },
      {
        "title": "Stag beetles take flight",
        "body": "After several years as a larva inside dead wood, Europe's largest beetle lives only a few weeks in the open. Males fly heavily in search of females."
      },
      {
        "title": "Glow-worms light up",
        "body": "The glow-worm is a beetle. The wingless female climbs a grass stem and lights the tip of her abdomen green to attract the flying males."
      },
      {
        "title": "Dragonflies rule the ponds",
        "body": "Dragonfly season is at its height. Males patrol their stretch of bank, chase off intruders and catch their prey in mid-air."
      },
      {
        "title": "The great green bush-cricket sings at dusk",
        "body": "From late afternoon, the male rubs his wings together and produces a long, rasping song that lasts for much of the night."
      },
      {
        "title": "Swifts are already leaving",
        "body": "As soon as the young have fledged, common swifts set off for Africa again. Overnight, the sky above towns falls silent."
      },
      {
        "title": "Praying mantises are fully grown",
        "body": "Mantises reach adult size at the end of summer. Green or brown, they wait motionless for an insect to come within reach of their grasping legs."
      },
      {
        "title": "Swallows gather on the wires",
        "body": "Before the great departure, young and adults gather by the dozen. They fill up on insects before crossing the Mediterranean and then the Sahara."
      },
      {
        "title": "Red deer stags are roaring",
        "body": "For a few weeks, the big stags roar to gather the hinds and keep rivals away. They almost forget to eat."
      },
      {
        "title": "Mantises lay their egg cases",
        "body": "The female lays her eggs in a foam that hardens in the air: the ootheca. This small beige case will protect around a hundred eggs until spring."
      },
      {
        "title": "Jays are hiding acorns everywhere",
        "body": "A Eurasian jay can bury several thousand acorns in one autumn. It forgets some of them, and that is how it plants oaks without knowing it."
      },
      {
        "title": "Common cranes cross the sky",
        "body": "Coming from northern Europe, cranes head for Spain in their tens of thousands. They fly in large Vs and their trumpeting calls carry a very long way."
      },
      {
        "title": "Starlings dance at dusk",
        "body": "Before settling at their roost, starlings form clouds of thousands of birds that ripple across the sky. Each follows its closest neighbours, and the whole flock turns as one."
      },
      {
        "title": "Tits tour the gardens together",
        "body": "In winter, blue tits, great tits and long-tailed tits travel in mixed flocks. Together they find food faster and spot predators sooner."
      },
      {
        "title": "The robin sings in midwinter",
        "body": "When almost every bird is silent, the robin keeps singing to defend its territory. Both males and females sing, sometimes at night under street lights."
      }
    ],
    "world": [
      {
        "title": "Tracks tell the story of the night",
        "body": "In the depth of winter, mud, frost and snow keep a record of nocturnal animals. A well-read trail tells you who passed, which way and how fast."
      },
      {
        "title": "Owls are calling",
        "body": "Many owls defend their territory in late winter, well before other birds. On a calm night, their calls carry a very long way."
      },
      {
        "title": "Birdsong starts again",
        "body": "It is the lengthening days, more than the warmth, that bring song back. Birds that stay all year are the first to mark their territory."
      },
      {
        "title": "The first pollinators emerge",
        "body": "On the first mild days, wild bees, flies and butterflies that spent the winter sheltered take to the air again, looking for the very first flowers."
      },
      {
        "title": "Frogs head back to the water",
        "body": "With the first mild rains, frogs and toads return to ponds and ditches to breed. The males call to attract the females."
      },
      {
        "title": "Migrant birds are back",
        "body": "Millions of birds return from their winter quarters to nest. Some have flown thousands of kilometres and come back to the same site as last year."
      },
      {
        "title": "The dawn chorus is at its peak",
        "body": "In spring, birds sing mostly in the hour around sunrise: the air is still, sound carries further and it is still too dark to look for food."
      },
      {
        "title": "Nests are being built everywhere",
        "body": "Twigs, moss, mud, spider silk: every species has its materials and its technique. One nest can take more than a thousand trips."
      },
      {
        "title": "Butterflies fill the meadows",
        "body": "With warmth and flowers, butterflies multiply. Many live as adults for only a few weeks, just long enough to breed."
      },
      {
        "title": "Young mammals are being born",
        "body": "Late spring is the season of births: food is plentiful and the young have all summer to grow. Many stay hidden, alone, while their mother feeds."
      },
      {
        "title": "Young birds leave the nest",
        "body": "Fledglings often leave before they can fly well. They spend a few days on the ground or in bushes, still fed by their parents."
      },
      {
        "title": "Summer nights come alive",
        "body": "From dusk, bats come out to hunt. A single bat can eat several hundred insects in one night, found by the echo of its calls."
      },
      {
        "title": "Dragonflies rule the ponds",
        "body": "Dragonfly season is at its height. Males patrol their stretch of bank, chase off intruders and catch their prey in mid-air."
      },
      {
        "title": "Singing insects take over",
        "body": "When the birds fall silent, grasshoppers, bush-crickets, crickets and cicadas fill the soundscape. Each species has its own rhythm, like a signature."
      },
      {
        "title": "Lizards bask in the sun",
        "body": "Reptiles need warmth to be active. In the morning, they bask on a stone or a wall before going off to hunt."
      },
      {
        "title": "Spiders spin their biggest webs",
        "body": "By late summer, orb-weaving spiders are fully grown and their webs are the largest of the year. Many rebuild theirs every day."
      },
      {
        "title": "Birds gather before leaving",
        "body": "Before migrating, many species flock together and feast on insects or fruit to build reserves. Some almost double their weight."
      },
      {
        "title": "Migrants travel by night",
        "body": "Most small birds migrate at night, safe from predators and in calmer air. They find their way using the stars and the Earth's magnetic field."
      },
      {
        "title": "It is time to stock up",
        "body": "Rodents and birds hide seeds and nuts for the winter. Some are forgotten, and that is how many trees get planted."
      },
      {
        "title": "Life hides under the fallen leaves",
        "body": "Leaf litter shelters woodlice, millipedes, slugs, ground beetles and spiders. They are the ones that turn leaves into soil."
      },
      {
        "title": "Winter visitors arrive",
        "body": "Birds from colder regions come to spend the winter where food stays within reach. Lakes and ponds fill with new species."
      },
      {
        "title": "Roosts fill up at dusk",
        "body": "In the cold season, many birds sleep together, sometimes in their thousands. They keep each other warm and a group spots danger sooner."
      },
      {
        "title": "Small birds travel in flocks",
        "body": "In winter, several species move around together to find food. Together they find it faster and spot predators sooner."
      },
      {
        "title": "Many animals spend the winter in slow motion",
        "body": "Bats, reptiles, amphibians and many insects slow their bodies down to last without eating. Their heart sometimes beats only a few times a minute."
      }
    ]
  }
};
